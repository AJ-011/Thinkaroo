const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const DATA_FILE = path.join(__dirname, 'sessions.json');

let sessions = [];

const ensureStoreLoaded = () => {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = { sessions: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    sessions = [];
    return;
  }

  const fileContents = fs.readFileSync(DATA_FILE, 'utf-8');
  try {
    const parsed = JSON.parse(fileContents);
    sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  } catch (error) {
    console.error('Failed to parse sessions store. Starting with an empty store.', error);
    sessions = [];
  }
};

ensureStoreLoaded();

const persist = () => {
  const payload = { sessions };
  fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf-8');
};

const getSession = (sessionId) => sessions.find((session) => session.id === sessionId);

const findSessionByUserAndStory = (userId, storyId) =>
  sessions.find(
    (session) => session.userId === userId && session.storyId === storyId
  );

const createSession = ({ storyId, userId = null }) => {
  const now = new Date().toISOString();
  const session = {
    id: randomUUID(),
    storyId,
    userId,
    currentChallengeIndex: 0,
    completedChallenges: [],
    status: 'in_progress',
    createdAt: now,
    updatedAt: now,
  };

  sessions.push(session);
  persist();
  return session;
};

const updateSession = (sessionId, updates = {}) => {
  const session = getSession(sessionId);
  if (!session) {
    return null;
  }

  if (
    typeof updates.currentChallengeIndex === 'number' &&
    updates.currentChallengeIndex >= 0
  ) {
    session.currentChallengeIndex = updates.currentChallengeIndex;
  }

  if (Array.isArray(updates.completedChallenges)) {
    const uniqueIds = Array.from(new Set(updates.completedChallenges));
    session.completedChallenges = uniqueIds;
  }

  if (typeof updates.status === 'string') {
    session.status = updates.status;
  }

  session.updatedAt = new Date().toISOString();
  persist();
  return session;
};

module.exports = {
  createSession,
  findSessionByUserAndStory,
  getSession,
  updateSession,
};
