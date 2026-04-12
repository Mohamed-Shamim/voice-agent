import { query } from '../api/db.js';

async function initDb() {
  console.log('🚀 Initializing Database (Secure Version)...');

  try {
    // 1. Create Users Table
    await query(`
      CREATE TABLE IF NOT EXISTS public.users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        is_verified BOOLEAN DEFAULT FALSE,
        verification_token TEXT,
        verification_token_expires_at TIMESTAMPTZ,
        reset_token TEXT,
        reset_token_expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ Users table ready');

    // 2. Create Sessions Table
    await query(`
      CREATE TABLE IF NOT EXISTS public.sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
        refresh_token TEXT UNIQUE NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        user_agent TEXT,
        ip TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ Sessions table ready');

    // 3. Create Agents Table (Updated for user_id and detailed fields)
    await query(`
      CREATE TABLE IF NOT EXISTS public.agents (
        id TEXT PRIMARY KEY,
        user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        role TEXT,
        use_case TEXT,
        voice TEXT,
        tone TEXT,
        instructions TEXT,
        img TEXT,
        config JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ Agents table ready');

    // 4. Create API Keys Table (Updated for user_id and hash)
    await query(`
      CREATE TABLE IF NOT EXISTS public.api_keys (
        id TEXT PRIMARY KEY,
        user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        key_hash TEXT UNIQUE NOT NULL,
        owner TEXT,
        note TEXT,
        active BOOLEAN DEFAULT TRUE,
        use_count INTEGER DEFAULT 0,
        last_used TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ API Keys table ready');

    console.log('✨ All tables initialized successfully!');
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
    process.exit(1);
  }
}

initDb();
