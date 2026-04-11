import { query } from './db.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEYS_DATA_FILE = path.resolve(__dirname, '../../data/api-keys.json');

const schema = `
-- Drop existing tables if they exist (CAUTION: Removes data)
-- DROP TABLE IF EXISTS agents;
-- DROP TABLE IF EXISTS api_keys;

-- Agents Table
CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    use_case TEXT NOT NULL,
    voice TEXT NOT NULL,
    tone TEXT NOT NULL,
    instructions TEXT,
    img TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- API Keys Table
CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL,
    owner TEXT,
    note TEXT,
    active BOOLEAN DEFAULT true,
    last_used TIMESTAMP WITH TIME ZONE,
    use_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

async function init() {
  try {
    console.log('[InitDB] Starting database initialization...');
    
    // Create tables
    await query(schema);
    console.log('✅ Tables created successfully.');

    // ── Optional: Migrate existing API keys from JSON ───────────────────────
    if (fs.existsSync(KEYS_DATA_FILE)) {
      console.log('[InitDB] Found existing api-keys.json. Migrating data...');
      const keysData = JSON.parse(fs.readFileSync(KEYS_DATA_FILE, 'utf8'));
      const keys = Object.values(keysData);

      for (const k of keys) {
        // Check if already exists to avoid duplicates
        const res = await query('SELECT id FROM api_keys WHERE id = $1', [k.id]);
        if (res.rowCount === 0) {
          await query(
            `INSERT INTO api_keys (id, name, key_hash, owner, note, active, last_used, use_count, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [k.id, k.name, k.key, k.owner || '', k.note || '', k.active !== false, k.lastUsed, k.useCount || 0, k.createdAt]
          );
          console.log(`  Migrated key: ${k.name} (${k.id})`);
        }
      }
      console.log('✅ API keys migration complete.');
    }

    console.log('[InitDB] Initialization finished.');
    process.exit(0);
  } catch (err) {
    console.error('[InitDB] ❌ Initialization failed:', err.message);
    process.exit(1);
  }
}

init();
