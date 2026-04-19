import { pool } from "../api/db.js";

async function migrate() {
  console.log("🚀 Starting Embedding Dimension Migration (1536 -> 768)...");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Drop existing index that depends on the vector column
    console.log("🗑️ Dropping existing vector index...");
    await client.query("DROP INDEX IF EXISTS website_chunks_ivfflat_idx;");

    // 2. Alter column type.
    // Note: This will drop existing data if it's not compatible,
    // but since we are changing dimensions, we MUST drop it or set it to NULL.
    // We choose to clear it as 1536-dim data is useless for 768-dim models.
    console.log(
      "⚙️ Altering embedding column to vector(768) and clearing old data...",
    );
    await client.query(
      "ALTER TABLE website_chunks ALTER COLUMN embedding TYPE vector(768) USING NULL;",
    );

    // 3. Re-create the index
    console.log("🏗️ Re-creating vector index for 768 dimensions...");
    await client.query(`
      CREATE INDEX IF NOT EXISTS website_chunks_ivfflat_idx
      ON website_chunks USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100);
    `);

    await client.query("COMMIT");
    console.log(
      "✅ Migration successful! website_chunks.embedding is now vector(768).",
    );
    console.log(
      "ℹ️ Note: Existing embeddings were cleared. Please re-crawl your websites.",
    );
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("❌ Migration failed:", err.message);
  } finally {
    client.release();
    process.exit(0);
  }
}

migrate();
