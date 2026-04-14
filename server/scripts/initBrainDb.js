import { pool } from "../api/db.js";

async function initBrainDb() {
  console.log("🔄 Initializing Auto Website Brain Database...");

  try {
    // Enable pgvector extension
    try {
      await pool.query("CREATE EXTENSION IF NOT EXISTS vector;");
      console.log('✅ Extension "vector" enabled.');
    } catch (err) {
      console.log(
        '⚠️ Could not create extension "vector". Note: This requires superuser privileges or a supported host (like Neon/Supabase). Error:',
        err.message,
      );
    }

    // 1. websites
    await pool.query(`
      CREATE TABLE IF NOT EXISTS websites (
          id VARCHAR(50) PRIMARY KEY,
          domain VARCHAR(255) NOT NULL,
          user_id VARCHAR(50) NOT NULL,
          status VARCHAR(50) DEFAULT 'pending',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (domain, user_id)
      );
    `);
    console.log('✅ Table "websites" created.');

    // 2. website_chunks (requires vector)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS website_chunks (
          id SERIAL PRIMARY KEY,
          site_id VARCHAR(50),
          content TEXT NOT NULL,
          metadata JSONB,
          embedding vector(1536),
          CONSTRAINT fk_site
            FOREIGN KEY(site_id) 
            REFERENCES websites(id)
            ON DELETE CASCADE
      );
    `);
    console.log('✅ Table "website_chunks" created.');

    // 3. products
    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
          id SERIAL PRIMARY KEY,
          site_id VARCHAR(50),
          name VARCHAR(255) NOT NULL,
          price VARCHAR(50),
          category VARCHAR(100),
          url TEXT,
          metadata JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_site
            FOREIGN KEY(site_id) 
            REFERENCES websites(id)
            ON DELETE CASCADE
      );
    `);
    console.log('✅ Table "products" created.');

    // 4. faqs
    await pool.query(`
      CREATE TABLE IF NOT EXISTS faqs (
          id SERIAL PRIMARY KEY,
          site_id VARCHAR(50),
          question TEXT NOT NULL,
          answer TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_site
            FOREIGN KEY(site_id) 
            REFERENCES websites(id)
            ON DELETE CASCADE
      );
    `);
    console.log('✅ Table "faqs" created.');

    console.log("🎉 Brain DB initialization complete!");
  } catch (error) {
    console.error("❌ Failed to initialize Brain DB:", error);
  } finally {
    process.exit(0);
  }
}

initBrainDb();
