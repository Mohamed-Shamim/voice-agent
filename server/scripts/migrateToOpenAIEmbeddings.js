/**
 * migrateToOpenAIEmbeddings.js
 *
 * One-time migration script: Vertex AI (768d) ➜ OpenAI text-embedding-3-small (1536d)
 *
 * What it does:
 *   1. Drops the old ivfflat index (can't change dimensions without doing this)
 *   2. Alters the embedding column from vector(768) to vector(1536), setting all
 *      existing embeddings to NULL (they'll be regenerated on next crawl)
 *   3. Recreates the ivfflat index for the new dimension
 *
 * Run once: node scripts/migrateToOpenAIEmbeddings.js
 */

import { pool } from "../api/db.js";
import "dotenv/config";

async function migrate() {
  const client = await pool.connect();
  console.log("🔄 Starting migration: Vertex AI (768d) → OpenAI (1536d)...");

  try {
    await client.query("BEGIN");

    // 1. Drop the old index (required before changing vector dimensions)
    console.log("  ⏳ Dropping old ivfflat index...");
    await client.query(
      "DROP INDEX IF EXISTS public.website_chunks_ivfflat_idx"
    );
    console.log("  ✅ Old index dropped.");

    // 2. Alter the column type — clears stale 768d embeddings
    console.log("  ⏳ Altering embedding column to vector(1536)...");
    await client.query(`
      ALTER TABLE public.website_chunks
        ALTER COLUMN embedding TYPE vector(1536) USING NULL
    `);
    console.log("  ✅ Column migrated to vector(1536). Old embeddings cleared.");

    // 3. Recreate ivfflat index for 1536 dimensions
    console.log("  ⏳ Recreating ivfflat index for 1536d...");
    await client.query(`
      CREATE INDEX IF NOT EXISTS website_chunks_ivfflat_idx
        ON public.website_chunks
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100)
    `);
    console.log("  ✅ New index created.");

    await client.query("COMMIT");
    console.log(
      "\n🎉 Migration complete! Re-crawl your websites to regenerate embeddings."
    );
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("❌ Migration failed:", err.message);
    process.exit(1);
  } finally {
    client.release();
    process.exit(0);
  }
}

migrate();
