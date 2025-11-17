// thinkaroo-backend/server.js

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { supabase } = require('./config/supabase');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

app.get('/api/ping', (_req, res) => {
  res.json({ ok: true });
});

// Get all published stories with their challenges
app.get('/api/stories', async (_req, res) => {
  try {
    const { data: stories, error } = await supabase
      .from('stories')
      .select(`
        *,
        challenges (*)
      `)
      .eq('is_published', true)
      .order('display_order');

    if (error) throw error;

    res.json({ stories });
  } catch (error) {
    console.error('Error fetching stories:', error);
    res.status(500).json({ error: 'Failed to fetch stories.' });
  }
});

// Get specific story with challenges
app.get('/api/stories/:storyId', async (req, res) => {
  try {
    const { data: story, error } = await supabase
      .from('stories')
      .select(`
        *,
        challenges (*)
      `)
      .eq('id', req.params.storyId)
      .single();

    if (error || !story) {
      return res.status(404).json({ error: 'Story not found.' });
    }

    res.json({ story });
  } catch (error) {
    console.error('Error fetching story:', error);
    res.status(500).json({ error: 'Failed to fetch story.' });
  }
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

// Create or retrieve a session for a child and story
app.post('/api/sessions', async (req, res) => {
  try {
    const { sessionId, storyId, childProfileId } = req.body || {};

    if (!sessionId && !storyId) {
      return res
        .status(400)
        .json({ error: 'Either sessionId or storyId is required.' });
    }

    // If sessionId provided, fetch existing session
    if (sessionId) {
      const { data: session, error } = await supabase
        .from('story_sessions')
        .select(`
          *,
          story:stories(*),
          completions:challenge_completions(challenge_id)
        `)
        .eq('id', sessionId)
        .single();

      if (error || !session) {
        return res.status(404).json({ error: 'Session not found.' });
      }

      // Get challenges for the story
      const { data: challenges } = await supabase
        .from('challenges')
        .select('*')
        .eq('story_id', session.story_id)
        .order('order_index');

      return res.json({
        session: {
          ...session,
          completedChallenges: session.completions.map((c) => c.challenge_id),
        },
        story: {
          ...session.story,
          challenges,
        },
      });
    }

    // Otherwise, create or fetch session by childProfileId + storyId
    if (!childProfileId) {
      return res.status(400).json({ error: 'childProfileId is required.' });
    }

    // Check if session already exists
    let { data: existingSession } = await supabase
      .from('story_sessions')
      .select(`
        *,
        completions:challenge_completions(challenge_id)
      `)
      .eq('child_profile_id', childProfileId)
      .eq('story_id', storyId)
      .single();

    let session;
    let statusCode = 200;

    if (!existingSession) {
      // Create new session
      const { data: newSession, error: createError } = await supabase
        .from('story_sessions')
        .insert({
          child_profile_id: childProfileId,
          story_id: storyId,
          current_challenge_index: 0,
          status: 'in_progress',
        })
        .select(`
          *,
          completions:challenge_completions(challenge_id)
        `)
        .single();

      if (createError) throw createError;

      session = newSession;
      statusCode = 201;
    } else {
      session = existingSession;
    }

    // Fetch story with challenges
    const { data: story, error: storyError } = await supabase
      .from('stories')
      .select(`
        *,
        challenges (*)
      `)
      .eq('id', storyId)
      .single();

    if (storyError) throw storyError;

    res.status(statusCode).json({
      session: {
        ...session,
        completedChallenges: session.completions?.map((c) => c.challenge_id) || [],
      },
      story,
    });
  } catch (error) {
    console.error('Error managing session:', error);
    res.status(500).json({ error: 'Failed to manage session.' });
  }
});

// Get session by ID
app.get('/api/sessions/:sessionId', async (req, res) => {
  try {
    const { data: session, error } = await supabase
      .from('story_sessions')
      .select(`
        *,
        story:stories(*),
        completions:challenge_completions(challenge_id)
      `)
      .eq('id', req.params.sessionId)
      .single();

    if (error || !session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    // Get challenges for the story
    const { data: challenges } = await supabase
      .from('challenges')
      .select('*')
      .eq('story_id', session.story_id)
      .order('order_index');

    res.json({
      session: {
        ...session,
        completedChallenges: session.completions.map((c) => c.challenge_id),
      },
      story: {
        ...session.story,
        challenges,
      },
    });
  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ error: 'Failed to fetch session.' });
  }
});

// Update session progress
app.patch('/api/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { currentChallengeIndex, completedChallengeId, status } = req.body || {};

    // Fetch existing session
    const { data: existingSession, error: fetchError } = await supabase
      .from('story_sessions')
      .select('*, story:stories(*, challenges(*))')
      .eq('id', sessionId)
      .single();

    if (fetchError || !existingSession) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    // Validate challenge index
    if (
      typeof currentChallengeIndex === 'number' &&
      (currentChallengeIndex < 0 ||
        currentChallengeIndex > existingSession.story.challenges.length)
    ) {
      return res.status(400).json({ error: 'Challenge index out of range.' });
    }

    // Update session
    const updates = {};
    if (typeof currentChallengeIndex === 'number') {
      updates.current_challenge_index = currentChallengeIndex;
    }
    if (status) {
      updates.status = status;
      if (status === 'completed') {
        updates.completed_at = new Date().toISOString();
      }
    }
    updates.last_activity_at = new Date().toISOString();

    const { data: updatedSession, error: updateError } = await supabase
      .from('story_sessions')
      .update(updates)
      .eq('id', sessionId)
      .select()
      .single();

    if (updateError) throw updateError;

    // Add challenge completion if provided
    if (completedChallengeId) {
      const validChallenge = existingSession.story.challenges.find(
        (c) => c.id === completedChallengeId
      );

      if (!validChallenge) {
        return res.status(400).json({ error: 'Invalid challenge identifier.' });
      }

      // Insert challenge completion (upsert to handle duplicates)
      await supabase
        .from('challenge_completions')
        .upsert({
          session_id: sessionId,
          challenge_id: completedChallengeId,
        })
        .select();

      // Log activity
      await supabase
        .from('activity_logs')
        .insert({
          child_profile_id: existingSession.child_profile_id,
          session_id: sessionId,
          activity_type: 'challenge_completed',
          metadata: { challenge_id: completedChallengeId },
        });
    }

    // Fetch updated completions
    const { data: completions } = await supabase
      .from('challenge_completions')
      .select('challenge_id')
      .eq('session_id', sessionId);

    res.json({
      session: {
        ...updatedSession,
        completedChallenges: completions?.map((c) => c.challenge_id) || [],
      },
      story: existingSession.story,
    });
  } catch (error) {
    console.error('Error updating session:', error);
    res.status(500).json({ error: 'Failed to update session.' });
  }
});

// Chat with AI (Zuzu) and save conversation history
app.post('/api/chat', async (req, res) => {
  try {
    const { history, newMessage, sessionId } = req.body;
    if (!newMessage) {
      return res.status(400).json({ error: 'No new message provided.' });
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Get or create conversation for this session
    let conversation;
    if (sessionId) {
      let { data: existingConv } = await supabase
        .from('chat_conversations')
        .select('*')
        .eq('session_id', sessionId)
        .single();

      if (!existingConv) {
        const { data: newConv } = await supabase
          .from('chat_conversations')
          .insert({ session_id: sessionId })
          .select()
          .single();
        conversation = newConv;
      } else {
        conversation = existingConv;
      }
    }

    const chat = model.startChat({
      history: history || [],
    });

    const result = await chat.sendMessage(newMessage);
    const response = await result.response;
    const aiResponse = response.text();

    // Save conversation messages to database
    if (conversation) {
      // Save user message
      await supabase
        .from('chat_messages')
        .insert({
          conversation_id: conversation.id,
          role: 'user',
          content: newMessage,
        });

      // Save AI response
      await supabase
        .from('chat_messages')
        .insert({
          conversation_id: conversation.id,
          role: 'model',
          content: aiResponse,
        });
    }

    res.json({ response: aiResponse });
  } catch (error) {
    console.error('Error communicating with Gemini:', error);
    res.status(500).json({ error: 'Failed to get response from AI.' });
  }
});

app.listen(PORT, () => {
  console.log(`dYs? Server is running on http://localhost:${PORT}`);
});
