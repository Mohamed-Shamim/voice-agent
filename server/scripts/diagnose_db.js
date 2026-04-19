import { query } from '../api/db.js';

async function diagnose() {
  try {
    console.log('--- Public Tables ---');
    const tableRes = await query("SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'");
    console.log(tableRes.rows.map(r => r.tablename));

    for (const table of tableRes.rows.map(r => r.tablename)) {
      console.log(`\n--- Columns in ${table} ---`);
      const colRes = await query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`, [table]);
      console.log(colRes.rows.map(r => `${r.column_name} (${r.data_type})`));
    }

  } catch (err) {
    console.error('Diagnosis failed:', err);
  } finally {
    process.exit(0);
  }
}

diagnose();
