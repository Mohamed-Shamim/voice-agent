
import { pool } from '../api/db.js';
import { logger } from '../utils/logger.js';

const SCHEMA = `
  -- Sessions table for cross-tab continuity
  CREATE TABLE IF NOT EXISTS public.sessions (
    id TEXT PRIMARY KEY,
    user_id UUID,
    last_active_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB DEFAULT '{}',
    variables JSONB DEFAULT '{}' -- Long-term user preferences
  );
  
  -- Ensure agent_id exists (in case table existed without it)
  ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS agent_id TEXT REFERENCES public.agents(id) ON DELETE CASCADE;

  -- API keys mapping for multi-provider support
  CREATE TABLE IF NOT EXISTS public.api_keys_mapping (
    id BIGSERIAL PRIMARY KEY,
    agent_id TEXT REFERENCES public.agents(id) ON DELETE CASCADE,
    provider TEXT NOT NULL, -- e.g., 'deepgram', 'openai', 'elevenlabs'
    api_key TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agent_id, provider)
  );

  -- Scraped cache for hybrid brain fast-path
  CREATE TABLE IF NOT EXISTS public.scraped_cache (
    url TEXT PRIMARY KEY,
    content TEXT,
    content_hash TEXT,
    last_scraped_at TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
  );

  -- Analytics Events for tracking conversions and drop-offs
  CREATE TABLE IF NOT EXISTS public.analytics_events (
    id BIGSERIAL PRIMARY KEY,
    session_id TEXT, -- Can be linked to public.sessions.id if available
    agent_id TEXT REFERENCES public.agents(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL, -- 'conversion', 'drop-off', 'intent_transition', 'click'
    url TEXT,
    payload JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
  );

  -- Add relevance_score to conversations for memory injection
  ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS relevance_score FLOAT DEFAULT 0;

  -- Indexing for performance
  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_agent_id ON public.sessions(agent_id);
  CREATE INDEX IF NOT EXISTS idx_analytics_agent_id ON public.analytics_events(agent_id);
  CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON public.analytics_events(event_type);
`;

async function initPlatformSchema() {
  try {
    logger.info('[Init] Initializing Platform-Grade Schema...');
    await pool.query(SCHEMA);
    logger.info('[Init] ✅ Platform Schema Ready.');
    process.exit(0);
  } catch (err) {
    logger.error({ err }, '[Init] ❌ Platform Schema Initialization Failed');
    process.exit(1);
  }
}

initPlatformSchema();
