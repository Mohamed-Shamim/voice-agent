import { pool } from '../api/db.js';

async function migrate() {
  console.log("🚀 Starting Embedding Dimension Migration (768 -> 3072)...");
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Drop existing index that depends on the vector column
    console.log("🗑️ Dropping existing vector index...");
    await client.query('DROP INDEX IF EXISTS website_chunks_ivfflat_idx;');

    // 2. Alter column type to 3072
    console.log("⚙️ Altering embedding column to vector(3072) and clearing old data...");
    await client.query('ALTER TABLE website_chunks ALTER COLUMN embedding TYPE vector(3072) USING NULL;');

    // 3. Re-create the index
    console.log("🏗️ Re-creating vector index for 3072 dimensions...");
    await client.query(`
      CREATE INDEX IF NOT EXISTS website_chunks_ivfflat_idx
      ON website_chunks USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100);
    `);

    await client.query('COMMIT');
    console.log("✅ Migration successful! website_chunks.embedding is now vector(3072).");
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("❌ Migration failed:", err.message);
  } finally {
    client.release();
    process.exit(0);
  }
}

migrate();
