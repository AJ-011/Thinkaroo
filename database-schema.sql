-- ============================================
-- THINKAROO DATABASE SCHEMA
-- PostgreSQL with Supabase
-- ============================================

-- ============================================
-- USERS & AUTHENTICATION
-- ============================================

-- Parent/Guardian accounts (uses Supabase Auth)
CREATE TABLE parents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    subscription_tier TEXT DEFAULT 'free' CHECK (subscription_tier IN ('free', 'premium', 'family')),
    subscription_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Child profiles (multiple per parent)
CREATE TABLE child_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id UUID REFERENCES parents(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    age INTEGER CHECK (age >= 3 AND age <= 12),
    avatar_url TEXT,
    favorite_theme TEXT,
    daily_challenge_time TIME,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_child_name_per_parent UNIQUE (parent_id, name)
);

-- Indexes for quick child lookup
CREATE INDEX idx_child_profiles_parent_id ON child_profiles(parent_id);
CREATE INDEX idx_child_profiles_active ON child_profiles(is_active) WHERE is_active = true;

-- ============================================
-- STORIES & CHALLENGES
-- ============================================

-- Stories catalog
CREATE TABLE stories (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    summary TEXT,
    theme TEXT,
    duration TEXT,
    goal TEXT,
    moral TEXT,
    narrative_text TEXT,
    audio_url TEXT,
    cues_data JSONB,
    image_url TEXT,
    age_range_min INTEGER DEFAULT 5,
    age_range_max INTEGER DEFAULT 10,
    difficulty_level INTEGER DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
    is_published BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Individual challenges within stories
CREATE TABLE challenges (
    id TEXT PRIMARY KEY,
    story_id TEXT REFERENCES stories(id) ON DELETE CASCADE,
    order_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    summary TEXT,
    steps JSONB NOT NULL,
    extension TEXT,
    lesson TEXT,
    duration TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_challenge_order UNIQUE (story_id, order_index)
);

-- Indexes for efficient challenge lookup
CREATE INDEX idx_challenges_story_id ON challenges(story_id);
CREATE INDEX idx_challenges_order ON challenges(story_id, order_index);

-- ============================================
-- PROGRESS TRACKING
-- ============================================

-- Story sessions (one per child per story)
CREATE TABLE story_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    child_profile_id UUID REFERENCES child_profiles(id) ON DELETE CASCADE,
    story_id TEXT REFERENCES stories(id) ON DELETE CASCADE,
    current_challenge_index INTEGER DEFAULT 0,
    status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'paused', 'abandoned')),
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    last_activity_at TIMESTAMPTZ DEFAULT NOW(),
    total_time_spent_seconds INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_child_story_session UNIQUE (child_profile_id, story_id)
);

-- Indexes for quick session lookup
CREATE INDEX idx_story_sessions_child ON story_sessions(child_profile_id);
CREATE INDEX idx_story_sessions_status ON story_sessions(status);
CREATE INDEX idx_story_sessions_activity ON story_sessions(last_activity_at);

-- Challenge completions
CREATE TABLE challenge_completions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES story_sessions(id) ON DELETE CASCADE,
    challenge_id TEXT REFERENCES challenges(id) ON DELETE CASCADE,
    completed_at TIMESTAMPTZ DEFAULT NOW(),
    time_spent_seconds INTEGER,
    notes TEXT,

    CONSTRAINT unique_session_challenge UNIQUE (session_id, challenge_id)
);

-- Indexes for completion queries
CREATE INDEX idx_challenge_completions_session ON challenge_completions(session_id);
CREATE INDEX idx_challenge_completions_challenge ON challenge_completions(challenge_id);
CREATE INDEX idx_challenge_completions_completed_at ON challenge_completions(completed_at);

-- ============================================
-- AI CHAT CONVERSATIONS
-- ============================================

-- Chat conversations (one per session)
CREATE TABLE chat_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES story_sessions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_conversation_per_session UNIQUE (session_id)
);

-- Individual chat messages
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID REFERENCES chat_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'model')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for efficient message retrieval
CREATE INDEX idx_chat_messages_conversation ON chat_messages(conversation_id, created_at);

-- ============================================
-- ACTIVITY LOGGING
-- ============================================

-- Activity log for tracking engagement
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    child_profile_id UUID REFERENCES child_profiles(id) ON DELETE CASCADE,
    session_id UUID REFERENCES story_sessions(id) ON DELETE SET NULL,
    activity_type TEXT NOT NULL CHECK (activity_type IN (
        'story_started',
        'story_completed',
        'challenge_started',
        'challenge_completed',
        'chat_interaction',
        'audio_played',
        'session_paused',
        'session_resumed'
    )),
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for analytics queries
CREATE INDEX idx_activity_logs_child ON activity_logs(child_profile_id);
CREATE INDEX idx_activity_logs_session ON activity_logs(session_id);
CREATE INDEX idx_activity_logs_type ON activity_logs(activity_type);
CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at);

-- ============================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- ============================================

-- Update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to tables with updated_at
CREATE TRIGGER update_parents_updated_at BEFORE UPDATE ON parents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_child_profiles_updated_at BEFORE UPDATE ON child_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stories_updated_at BEFORE UPDATE ON stories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_challenges_updated_at BEFORE UPDATE ON challenges
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_story_sessions_updated_at BEFORE UPDATE ON story_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_chat_conversations_updated_at BEFORE UPDATE ON chat_conversations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Parents can only see their own data
CREATE POLICY "Parents can view own profile"
    ON parents FOR SELECT
    USING (auth.uid() = auth_user_id);

CREATE POLICY "Parents can update own profile"
    ON parents FOR UPDATE
    USING (auth.uid() = auth_user_id);

CREATE POLICY "Parents can insert own profile"
    ON parents FOR INSERT
    WITH CHECK (auth.uid() = auth_user_id);

-- Parents can only access their own children's profiles
CREATE POLICY "Parents can view own children"
    ON child_profiles FOR SELECT
    USING (parent_id IN (
        SELECT id FROM parents WHERE auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can insert own children"
    ON child_profiles FOR INSERT
    WITH CHECK (parent_id IN (
        SELECT id FROM parents WHERE auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can update own children"
    ON child_profiles FOR UPDATE
    USING (parent_id IN (
        SELECT id FROM parents WHERE auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can delete own children"
    ON child_profiles FOR DELETE
    USING (parent_id IN (
        SELECT id FROM parents WHERE auth_user_id = auth.uid()
    ));

-- Story sessions: Parents can access sessions for their children
CREATE POLICY "Parents can view children's sessions"
    ON story_sessions FOR SELECT
    USING (child_profile_id IN (
        SELECT cp.id FROM child_profiles cp
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can manage children's sessions"
    ON story_sessions FOR ALL
    USING (child_profile_id IN (
        SELECT cp.id FROM child_profiles cp
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

-- Challenge completions: Parents can view their children's completions
CREATE POLICY "Parents can view children's completions"
    ON challenge_completions FOR SELECT
    USING (session_id IN (
        SELECT ss.id FROM story_sessions ss
        JOIN child_profiles cp ON ss.child_profile_id = cp.id
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can manage children's completions"
    ON challenge_completions FOR ALL
    USING (session_id IN (
        SELECT ss.id FROM story_sessions ss
        JOIN child_profiles cp ON ss.child_profile_id = cp.id
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

-- Chat: Parents can view their children's chats
CREATE POLICY "Parents can view children's conversations"
    ON chat_conversations FOR SELECT
    USING (session_id IN (
        SELECT ss.id FROM story_sessions ss
        JOIN child_profiles cp ON ss.child_profile_id = cp.id
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can manage children's conversations"
    ON chat_conversations FOR ALL
    USING (session_id IN (
        SELECT ss.id FROM story_sessions ss
        JOIN child_profiles cp ON ss.child_profile_id = cp.id
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can view children's chat messages"
    ON chat_messages FOR SELECT
    USING (conversation_id IN (
        SELECT cc.id FROM chat_conversations cc
        JOIN story_sessions ss ON cc.session_id = ss.id
        JOIN child_profiles cp ON ss.child_profile_id = cp.id
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can manage children's chat messages"
    ON chat_messages FOR ALL
    USING (conversation_id IN (
        SELECT cc.id FROM chat_conversations cc
        JOIN story_sessions ss ON cc.session_id = ss.id
        JOIN child_profiles cp ON ss.child_profile_id = cp.id
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

-- Activity logs: Parents can view their children's activity
CREATE POLICY "Parents can view children's activity"
    ON activity_logs FOR SELECT
    USING (child_profile_id IN (
        SELECT cp.id FROM child_profiles cp
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

CREATE POLICY "Parents can manage children's activity"
    ON activity_logs FOR ALL
    USING (child_profile_id IN (
        SELECT cp.id FROM child_profiles cp
        JOIN parents p ON cp.parent_id = p.id
        WHERE p.auth_user_id = auth.uid()
    ));

-- Stories and challenges are publicly readable (no RLS needed, but enable for consistency)
ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Stories are publicly readable"
    ON stories FOR SELECT
    USING (is_published = true);

CREATE POLICY "Challenges are publicly readable"
    ON challenges FOR SELECT
    USING (true);
