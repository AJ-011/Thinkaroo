// thinkaroo-backend/server.js

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const { stories } = require('./data/challenges');
const {
  createSession,
  findSessionByUserAndStory,
  getSession,
  updateSession,
} = require('./data/sessionsStore');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

app.get('/api/ping', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/stories', (_req, res) => {
  res.json({ stories });
});

app.get('/api/stories/:storyId', (req, res) => {
  const story = stories.find((item) => item.id === req.params.storyId);
  if (!story) {
    return res.status(404).json({ error: 'Story not found.' });
  }

  res.json({ story });
});

// Serve story audio file (MP3)
app.get('/api/stories/:storyId/audio', (req, res) => {
  const { storyId } = req.params;
  const audioPath = path.join(__dirname, 'story-assets', `${storyId}.mp3`);

  if (!fs.existsSync(audioPath)) {
    return res.status(404).json({ error: 'Audio file not found for this story.' });
  }

  // Set proper headers for audio streaming
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Accept-Ranges', 'bytes');
  res.sendFile(audioPath);
});

// Serve story cues/subtitles (JSON with sentence and word timing data)
app.get('/api/stories/:storyId/cues', (req, res) => {
  const { storyId } = req.params;
  const cuePath = path.join(__dirname, 'story-assets', `${storyId}.json`);

  if (!fs.existsSync(cuePath)) {
    return res.status(404).json({ error: 'Cue file not found for this story.' });
  }

  try {
    const cueData = JSON.parse(fs.readFileSync(cuePath, 'utf-8'));
    res.json(cueData);
  } catch (error) {
    console.error('Error reading cue file:', error);
    res.status(500).json({ error: 'Failed to read cue file.' });
  }
});

app.post('/api/sessions', (req, res) => {
  const { sessionId, storyId, userId } = req.body || {};

  if (!sessionId && !storyId) {
    return res
      .status(400)
      .json({ error: 'Either sessionId or storyId is required.' });
  }

  if (sessionId) {
    const session = getSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const story = stories.find((item) => item.id === session.storyId);
    return res.json({ session, story });
  }

  const story = stories.find((item) => item.id === storyId);
  if (!story) {
    return res.status(404).json({ error: 'Story not found.' });
  }

  let session = null;
  if (userId) {
    session = findSessionByUserAndStory(userId, storyId);
  }

  let statusCode = 200;
  if (!session) {
    session = createSession({ storyId, userId });
    statusCode = 201;
  }

  res.status(statusCode).json({ session, story });
});

app.get('/api/sessions/:sessionId', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const story = stories.find((item) => item.id === session.storyId);
  res.json({ session, story });
});

app.patch('/api/sessions/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const { currentChallengeIndex, completedChallengeId, status } = req.body || {};

  const existingSession = getSession(sessionId);
  if (!existingSession) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const story = stories.find((item) => item.id === existingSession.storyId);

  if (
    typeof currentChallengeIndex === 'number' &&
    (currentChallengeIndex < 0 ||
      currentChallengeIndex > story.challenges.length)
  ) {
    return res.status(400).json({ error: 'Challenge index out of range.' });
  }

  const nextCompleted = new Set(existingSession.completedChallenges);
  if (completedChallengeId) {
    const validChallenge = story.challenges.find(
      (challenge) => challenge.id === completedChallengeId
    );

    if (!validChallenge) {
      return res.status(400).json({ error: 'Invalid challenge identifier.' });
    }

    nextCompleted.add(completedChallengeId);
  }

  const updatedSession = updateSession(sessionId, {
    currentChallengeIndex,
    completedChallenges: Array.from(nextCompleted),
    status,
  });

  res.json({ session: updatedSession, story });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { history, newMessage, storyId } = req.body;
    if (!newMessage) {
      return res.status(400).json({ error: 'No new message provided.' });
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Load story context from backend if storyId provided and history is empty
    let contextualHistory = history || [];
    if (storyId && contextualHistory.length === 0) {
      const cuePath = path.join(__dirname, 'story-assets', `${storyId}.json`);
      if (fs.existsSync(cuePath)) {
        const cueData = JSON.parse(fs.readFileSync(cuePath, 'utf-8'));
        const storyText = cueData.text || '';

        // Add system context as first message
        contextualHistory = [
          {
            role: 'user',
            parts: [{ text: `You are Zuzu, a helpful AI assistant for children. Help them understand this story: "${storyText}"` }]
          },
          {
            role: 'model',
            parts: [{ text: 'Hi! I\'m Zuzu! I\'m excited to talk about this story with you!' }]
          }
        ];
      }
    }

    const chat = model.startChat({
      history: contextualHistory,
    });

    const result = await chat.sendMessage(newMessage);
    const response = await result.response;
    const aiResponse = response.text();

    res.json({ response: aiResponse });
  } catch (error) {
    console.error('Error communicating with Gemini:', error);
    res.status(500).json({ error: 'Failed to get response from AI.' });
  }
});

app.listen(PORT, () => {
  console.log(`dYs? Server is running on http://localhost:${PORT}`);
});
