import { query, pool } from '../api/db.js';
import { logger } from '../utils/logger.js';

async function migrate() {
  logger.info('🚀 Starting migration: UUID to TEXT for session and user IDs...');

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    logger.info('Dropping foreign keys to sessions and users...');
    
    // Drop known foreign keys
    await client.query(`ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_user_id_fkey;`);
    await client.query(`ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_user_id_fkey;`);
    await client.query(`ALTER TABLE public.api_keys DROP CONSTRAINT IF EXISTS api_keys_user_id_fkey;`);
    
    logger.info('Updating public.sessions.id type to TEXT...');
    await client.query(`
      ALTER TABLE public.sessions 
      ALTER COLUMN id TYPE TEXT USING id::TEXT;
    `);

    logger.info('Updating public.users.id type to TEXT...');
    await client.query(`
      ALTER TABLE public.users 
      ALTER COLUMN id TYPE TEXT USING id::TEXT;
    `);

    logger.info('Updating related columns to TEXT...');
    const columnsToUpdate = [
      ['public.sessions', 'user_id'],
      ['public.agents', 'user_id'],
      ['public.api_keys', 'user_id'],
      ['public.conversations', 'user_session']
    ];

    for (const [table, column] of columnsToUpdate) {
      try {
        await client.query(`
          ALTER TABLE ${table} 
          ALTER COLUMN ${column} TYPE TEXT USING ${column}::TEXT;
        `);
      } catch (err) {
        logger.warn(`Could not update ${table}.${column}: ${err.message}`);
      }
    }

    logger.info('Recreating foreign keys...');
    
    // Re-create foreign keys with TEXT types
    await client.query(`
      ALTER TABLE public.sessions 
      ADD CONSTRAINT sessions_user_id_fkey 
      FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
    `);
    
    await client.query(`
      ALTER TABLE public.agents 
      ADD CONSTRAINT agents_user_id_fkey 
      FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
    `);

    // Ensure metadata and variables columns exist on sessions
    await client.query(`
      ALTER TABLE public.sessions 
      ADD COLUMN IF NOT EXISTS agent_id TEXT,
      ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}',
      ADD COLUMN IF NOT EXISTS variables JSONB DEFAULT '{}',
      ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ DEFAULT NOW();
    `);

    logger.info('Relaxing NOT NULL constraints on refresh_token and expires_at...');
    await client.query(`
      ALTER TABLE public.sessions 
      ALTER COLUMN refresh_token DROP NOT NULL,
      ALTER COLUMN expires_at DROP NOT NULL;
    `);

    await client.query('COMMIT');
    logger.info('✅ Migration complete! Sessions and IDs are now TEXT-compatible.');
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error({ err }, '❌ Migration failed');
  } finally {
    client.release();
    process.exit(0);
  }
}

migrate();
