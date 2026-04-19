import { pool } from '../api/db.js';

async function migrate() {
  console.log("🚀 Starting Embedding Dimension Migration (Ensuring 768)...");
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Drop existing index
    console.log("🗑️ Dropping existing vector index...");
    await client.query('DROP INDEX IF EXISTS website_chunks_ivfflat_idx;');

    // 2. Alter column type to 768
    // We use USING NULL to clear data because mixing dimensions isn't possible
    console.log("⚙️ Altering embedding column to vector(768) and clearing old data...");
    await client.query('ALTER TABLE website_chunks ALTER COLUMN embedding TYPE vector(768) USING NULL;');

    // 3. Re-create the index (ivfflat is fine for 768)
    console.log("🏗️ Re-creating vector index for 768 dimensions...");
    await client.query(`
      CREATE INDEX IF NOT EXISTS website_chunks_ivfflat_idx
      ON website_chunks USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100);
    `);

    await client.query('COMMIT');
    console.log("✅ Migration successful! website_chunks.embedding is now vector(768).");
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("❌ Migration failed:", err.message);
  } finally {
    client.release();
    process.exit(0);
  }
}

migrate();
