#!/usr/bin/env node

/**
 * generateStoryAssets.js
 *
 * Usage:
 *   node scripts/generateStoryAssets.js --input ./stories/lost-chariot.txt --title "The Lost Chariot Wheel" --voice Joanna --output story-assets
 *
 * Generates two files:
 *   <output>/<slug>.mp3            // Narration audio
 *   <output>/<slug>.json           // Cue metadata with Polly speech marks and original text
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');
const { PollyClient, SynthesizeSpeechCommand } = require('@aws-sdk/client-polly');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');
const ffprobeStatic = require('ffprobe-static');

// Set ffmpeg and ffprobe paths
ffmpeg.setFfmpegPath(ffmpegStatic);
ffmpeg.setFfprobePath(ffprobeStatic.path);

const DEFAULT_VOICE = process.env.POLLY_VOICE_ID || 'Joanna';
const DEFAULT_REGION = process.env.AWS_REGION || 'us-east-1';
const DEFAULT_OUTPUT_DIR = 'story-assets';
const MAX_TEXT_LENGTH = 2900; // Safe limit for Polly (actual limit is 3000)

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const value = args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
    if (value === true) {
      console.warn(`Warning: flag "${arg}" is missing a value.`);
    } else {
      options[key] = value;
      i += 1;
    }
  }
  return options;
}

function slugify(input) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `story-${Date.now()}`;
}

async function readTextFile(filePath) {
  const absolute = path.resolve(filePath);
  return fs.promises.readFile(absolute, 'utf-8');
}

async function ensureDir(dirPath) {
  await fs.promises.mkdir(dirPath, { recursive: true });
}

/**
 * Split text into chunks at paragraph boundaries, staying under maxLength
 */
function splitTextIntoChunks(text, maxLength) {
  const lines = text.split('\n');
  const chunks = [];
  let currentChunk = '';

  for (const line of lines) {
    const testChunk = currentChunk ? currentChunk + '\n' + line : line;

    if (testChunk.length <= maxLength) {
      currentChunk = testChunk;
    } else {
      // Save current chunk if it has content
      if (currentChunk.trim()) {
        chunks.push(currentChunk);
      }

      // If single line is too long, split by sentences
      if (line.length > maxLength) {
        const sentences = line.match(/[^.!?]+[.!?]+/g) || [line];
        let sentenceChunk = '';

        for (const sentence of sentences) {
          if ((sentenceChunk + sentence).length <= maxLength) {
            sentenceChunk += sentence;
          } else {
            if (sentenceChunk.trim()) {
              chunks.push(sentenceChunk);
            }
            sentenceChunk = sentence;
          }
        }

        currentChunk = sentenceChunk;
      } else {
        currentChunk = line;
      }
    }
  }

  // Add the last chunk
  if (currentChunk.trim()) {
    chunks.push(currentChunk);
  }

  return chunks;
}

/**
 * Synthesize audio for a single chunk of text
 */
async function synthesizeAudioChunk(polly, params, outputPath) {
  const command = new SynthesizeSpeechCommand({
    OutputFormat: 'mp3',
    VoiceId: params.voiceId,
    Text: params.text,
    Engine: params.engine,
  });
  const response = await polly.send(command);
  if (!response.AudioStream) {
    throw new Error('Polly response missing AudioStream for MP3 output.');
  }
  await pipeline(response.AudioStream, fs.createWriteStream(outputPath));
}

/**
 * Get speech marks for a single chunk of text
 */
async function synthesizeSpeechMarks(polly, params) {
  const command = new SynthesizeSpeechCommand({
    OutputFormat: 'json',
    VoiceId: params.voiceId,
    SpeechMarkTypes: ['sentence', 'word'], // Request both sentence and word marks
    Text: params.text,
    Engine: params.engine,
  });
  const response = await polly.send(command);
  if (!response.AudioStream) {
    throw new Error('Polly response missing AudioStream for speech marks.');
  }

  const chunks = [];
  for await (const chunk of response.AudioStream) {
    chunks.push(chunk.toString());
  }
  const payload = chunks.join('');
  const lines = payload
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const marks = lines.map((line) => JSON.parse(line));
  return marks;
}

/**
 * Get duration of an MP3 file in milliseconds
 */
async function getAudioDuration(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      const duration = metadata.format.duration * 1000; // Convert to milliseconds
      resolve(duration);
    });
  });
}

/**
 * Concatenate multiple audio files into one
 */
async function concatenateAudioFiles(inputPaths, outputPath) {
  return new Promise((resolve, reject) => {
    const command = ffmpeg();

    // Add all input files
    inputPaths.forEach((filePath) => {
      command.input(filePath);
    });

    // Concatenate and output
    command
      .on('error', reject)
      .on('end', resolve)
      .mergeToFile(outputPath, path.dirname(outputPath));
  });
}

async function main() {
  const args = parseArgs();
  const inputPath = args.input;
  if (!inputPath) {
    console.error('Error: --input <file> is required.');
    process.exit(1);
  }

  const title = args.title || path.basename(inputPath, path.extname(inputPath));
  const voiceId = args.voice || DEFAULT_VOICE;
  const engine = args.engine || process.env.POLLY_ENGINE || 'standard';
  const outputDir = args.output || path.join(process.cwd(), DEFAULT_OUTPUT_DIR);

  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.warn(
      'AWS credentials not found in environment variables. Ensure AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are set or your default AWS profile is configured.'
    );
  }

  const polly = new PollyClient({
    region: DEFAULT_REGION,
  });

  console.log(`Reading story from ${inputPath}...`);
  const storyText = await readTextFile(inputPath);
  console.log(`Story length: ${storyText.length} characters`);

  // Split text into chunks if needed
  const chunks = storyText.length > MAX_TEXT_LENGTH
    ? splitTextIntoChunks(storyText, MAX_TEXT_LENGTH)
    : [storyText];

  console.log(`Split story into ${chunks.length} chunk(s)`);
  chunks.forEach((chunk, i) => {
    console.log(`  Chunk ${i + 1}: ${chunk.length} characters`);
  });

  await ensureDir(outputDir);
  const slug = slugify(title);
  const audioPath = path.join(outputDir, `${slug}.mp3`);
  const cuePath = path.join(outputDir, `${slug}.json`);
  const tempDir = path.join(outputDir, 'temp');
  await ensureDir(tempDir);

  // Generate audio and speech marks for each chunk
  const chunkAudioPaths = [];
  const allSpeechMarks = [];
  let cumulativeDuration = 0;

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const chunkAudioPath = path.join(tempDir, `chunk-${i}.mp3`);

    console.log(`\nProcessing chunk ${i + 1}/${chunks.length}...`);
    console.log(`Generating audio for chunk ${i + 1}...`);
    await synthesizeAudioChunk(
      polly,
      { text: chunk, voiceId, engine },
      chunkAudioPath
    );
    chunkAudioPaths.push(chunkAudioPath);

    console.log(`Requesting speech marks for chunk ${i + 1}...`);
    const speechMarks = await synthesizeSpeechMarks(polly, {
      text: chunk,
      voiceId,
      engine,
    });
    console.log(`Retrieved ${speechMarks.length} speech marks for chunk ${i + 1}`);

    // Adjust timestamps by cumulative duration
    const adjustedMarks = speechMarks.map((mark) => ({
      ...mark,
      time: mark.time + cumulativeDuration,
    }));
    allSpeechMarks.push(...adjustedMarks);

    // Get duration of this chunk for next offset
    const chunkDuration = await getAudioDuration(chunkAudioPath);
    console.log(`Chunk ${i + 1} duration: ${(chunkDuration / 1000).toFixed(2)}s`);
    cumulativeDuration += chunkDuration;
  }

  // Concatenate all audio chunks
  if (chunks.length > 1) {
    console.log(`\nConcatenating ${chunks.length} audio chunks...`);
    await concatenateAudioFiles(chunkAudioPaths, audioPath);
    console.log(`Saved complete audio to ${audioPath}`);

    // Clean up temporary files
    console.log('Cleaning up temporary files...');
    for (const tempFile of chunkAudioPaths) {
      await fs.promises.unlink(tempFile);
    }
    await fs.promises.rmdir(tempDir);
  } else {
    // Single chunk - just rename
    await fs.promises.rename(chunkAudioPaths[0], audioPath);
    await fs.promises.rmdir(tempDir);
    console.log(`Saved audio to ${audioPath}`);
  }

  // Save metadata with all speech marks
  const metadata = {
    title,
    voiceId,
    engine,
    generatedAt: new Date().toISOString(),
    text: storyText,
    durationMs: cumulativeDuration,
    chunkCount: chunks.length,
    cues: allSpeechMarks,
  };

  await fs.promises.writeFile(cuePath, JSON.stringify(metadata, null, 2), 'utf-8');
  console.log(`Saved cue metadata to ${cuePath}`);
  console.log(`Total speech marks: ${allSpeechMarks.length}`);
  console.log(`Total duration: ${(cumulativeDuration / 1000).toFixed(2)}s`);

  console.log('\n✅ Story asset generation complete!');
}

main().catch((error) => {
  console.error('Story asset generation failed.', error);
  process.exit(1);
});
