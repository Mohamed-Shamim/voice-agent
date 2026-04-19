
import { pool } from '../api/db.js';

async function checkSchema() {
  try {
    const tables = ['users', 'agents', 'api_keys'];
    for (const table of tables) {
      console.log(`\n--- Schema for table: ${table} ---`);
      const res = await pool.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = $1
      `, [table]);
      console.log(JSON.stringify(res.rows, null, 2));
    }
    await pool.end();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkSchema();
