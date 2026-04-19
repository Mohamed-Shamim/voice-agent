import { query, pool } from './db.js';
import { logger } from '../utils/logger.js';

/**
 * initDb.js — Full schema initialisation + safe migrations.
 *
 * All ALTER TABLE statements use ADD COLUMN IF NOT EXISTS so this is
 * safe to re-run on a live database. Existing rows keep their data.
 *
 * Run: node api/initDb.js
 */

// ── Base tables (CREATE IF NOT EXISTS) ──────────────────────────────────────

const CREATE_TABLES = `
-- pgvector extension (required for embedding storage)
CREATE EXTENSION IF NOT EXISTS vector;

-- Users
CREATE TABLE IF NOT EXISTS public.users (
  id          TEXT PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  name        TEXT,
  provider    TEXT DEFAULT 'email',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- API Keys
CREATE TABLE IF NOT EXISTS public.api_keys (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  key_hash    TEXT NOT NULL,
  user_id     TEXT,
  owner       TEXT,
  note        TEXT,
  active      BOOLEAN DEFAULT true,
  last_used   TIMESTAMPTZ,
  use_count   INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Agents
CREATE TABLE IF NOT EXISTS public.agents (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL DEFAULT 'legacy',
  name           TEXT NOT NULL,
  role           TEXT NOT NULL,
  use_case       TEXT NOT NULL,
  voice          TEXT NOT NULL,
  voice_id       TEXT,
  voice_provider TEXT,
  allowed_domain TEXT,
  tone           TEXT NOT NULL,
  instructions   TEXT,
  img            TEXT,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Websites
CREATE TABLE IF NOT EXISTS public.websites (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  agent_id      TEXT,
  domain        TEXT NOT NULL,
  status        TEXT DEFAULT 'pending',
  pages_crawled INT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS websites_domain_user_idx ON public.websites(domain, user_id);

-- Website Chunks (pgvector)
CREATE TABLE IF NOT EXISTS public.website_chunks (
  id        BIGSERIAL PRIMARY KEY,
  site_id   TEXT NOT NULL REFERENCES public.websites(id) ON DELETE CASCADE,
  content   TEXT NOT NULL,
  metadata  JSONB,
  embedding vector(1536)
);
CREATE INDEX IF NOT EXISTS website_chunks_ivfflat_idx
  ON public.website_chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Products
CREATE TABLE IF NOT EXISTS public.products (
  id         BIGSERIAL PRIMARY KEY,
  site_id    TEXT NOT NULL REFERENCES public.websites(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  price      TEXT,
  category   TEXT,
  url        TEXT,
  image_url  TEXT,
  metadata   JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- FAQs
CREATE TABLE IF NOT EXISTS public.faqs (
  id       BIGSERIAL PRIMARY KEY,
  site_id  TEXT NOT NULL REFERENCES public.websites(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer   TEXT NOT NULL
);

-- Analytics: Conversations
CREATE TABLE IF NOT EXISTS public.conversations (
  id               TEXT PRIMARY KEY,
  agent_id         TEXT NOT NULL,
  site_id          TEXT,
  user_session     TEXT,
  started_at       TIMESTAMPTZ DEFAULT NOW(),
  ended_at         TIMESTAMPTZ,
  duration_seconds INT,
  messages_count   INT DEFAULT 0,
  metadata         JSONB
);

-- Analytics: Events
CREATE TABLE IF NOT EXISTS public.events (
  id              BIGSERIAL PRIMARY KEY,
  conversation_id TEXT REFERENCES public.conversations(id) ON DELETE CASCADE,
  agent_id        TEXT NOT NULL,
  type            TEXT NOT NULL,
  payload         JSONB,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS events_agent_id_idx ON public.events(agent_id);
CREATE INDEX IF NOT EXISTS events_type_idx     ON public.events(type);
CREATE INDEX IF NOT EXISTS events_created_idx  ON public.events(created_at DESC);
`;

// ── Safe migrations (ADD COLUMN IF NOT EXISTS only) ─────────────────────────

const MIGRATIONS = [
  // agents: add new columns if upgrading from old schema
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS user_id        TEXT NOT NULL DEFAULT 'legacy'`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS voice_id       TEXT`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS voice_provider TEXT`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS allowed_domain TEXT`,
  // websites: add new columns
  `ALTER TABLE public.websites ADD COLUMN IF NOT EXISTS agent_id      TEXT`,
  `ALTER TABLE public.websites ADD COLUMN IF NOT EXISTS pages_crawled INT DEFAULT 0`,
  // api_keys: add user_id column (older schema used 'owner')
  `ALTER TABLE public.api_keys ADD COLUMN IF NOT EXISTS user_id TEXT`,
  // Migrate embedding column from Vertex AI (768d) to OpenAI text-embedding-3-small (1536d)
  `ALTER TABLE public.website_chunks ALTER COLUMN embedding TYPE vector(1536) USING NULL`,
];

async function init() {
  logger.info('[InitDB] Starting database initialisation...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Create all base tables
    await client.query(CREATE_TABLES);
    logger.info('[InitDB] ✅ Base tables ensured.');

    // 2. Run safe migrations
    for (const sql of MIGRATIONS) {
      await client.query(sql);
    }
    logger.info('[InitDB] ✅ Migrations applied.');

    await client.query('COMMIT');
    logger.info('[InitDB] ✅ Initialisation complete.');
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error({ err }, '[InitDB] ❌ Initialisation failed');
    process.exit(1);
  } finally {
    client.release();
    process.exit(0);
  }
}

init();
