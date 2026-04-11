import pg from 'pg';
import "dotenv/config";

const { Pool } = pg;

const connectionString = process.env.POSTGRES_URL;

if (!connectionString) {
  console.error("❌ POSTGRES_URL is not defined in .env");
}

export const pool = new Pool({
  connectionString,
  ssl: {
    rejectUnauthorized: false // Required for Neon connections
  }
});

/**
 * Execute a SQL query
 * @param {string} text 
 * @param {any[]} params 
 */
export async function query(text, params) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('[DB] executed query', { text, duration, rows: res.rowCount });
    return res;
  } catch (err) {
    console.error('[DB] query error:', err.message);
    throw err;
  }
}
