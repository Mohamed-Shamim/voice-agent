import { pool } from '../api/db.js';

async function checkColumns(tableName) {
  try {
    const res = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = $1;
    `, [tableName]);
    console.log(`Columns for ${tableName}:`);
    console.table(res.rows);
    await pool.end();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

const table = process.argv[2] || 'sessions';
checkColumns(table);
