import { pool, query } from "../api/db.js";

export const KnowledgeService = {
  /**
   * Save chunks with embeddings to pgvector
   */
  async saveChunks(siteId, chunksWithEmbeddings) {
    // We do this inside a transaction for safety
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      for (const item of chunksWithEmbeddings) {
        const { content, metadata, embedding } = item;
        // pgvector requires array strings like '[0.1, 0.2, ...]'
        const vectorString = `[${embedding.join(",")}]`;

        await client.query(
          `INSERT INTO website_chunks (site_id, content, metadata, embedding) 
           VALUES ($1, $2, $3, $4)`,
          [siteId, content, metadata, vectorString],
        );
      }

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Save structured JSON-LD data
   */
  async saveStructuredData(siteId, items) {
    for (const item of items) {
      const type = (item["@type"] || "").toLowerCase();

      if (type === "product" || type.includes("product")) {
        const name = item.name || "";
        const category = item.category || "";
        const url = item.url || "";
        const price = item.offers?.price
          ? `${item.offers.priceCurrency} ${item.offers.price}`
          : null;

        if (name) {
          await query(
            `INSERT INTO products (site_id, name, price, category, url, metadata) VALUES ($1, $2, $3, $4, $5, $6)`,
            [siteId, name, price, category, url, item],
          );
        }
      } else if (type === "faqpage") {
        const questions = item.mainEntity || [];
        for (const q of questions) {
          if (q.name && q.acceptedAnswer?.text) {
            await query(
              `INSERT INTO faqs (site_id, question, answer) VALUES ($1, $2, $3)`,
              [siteId, q.name, q.acceptedAnswer.text],
            );
          }
        }
      }
    }
  },

  /**
   * Semantic Vector Search for relevant chunks
   */
  async searchSimilarChunks(vector, siteId, limit = 4) {
    const vectorString = `[${vector.join(",")}]`;
    // <=> operator = cosine distance (best for OpenAI embeddings)
    // <-> operator = Euclidean distance
    const res = await query(
      `SELECT content, metadata, 1 - (embedding <=> $1) as similarity
       FROM website_chunks
       WHERE site_id = $2
       ORDER BY embedding <=> $1 ASC
       LIMIT $3`,
      [vectorString, siteId, limit],
    );

    return res.rows;
  },

  /**
   * Exact Match Search for Products
   */
  async searchProducts(siteId, category = null, name = null) {
    let sql = "SELECT * FROM products WHERE site_id = $1";
    const params = [siteId];

    if (category) {
      sql += ` AND category ILIKE $${params.length + 1}`;
      params.push(`%${category}%`);
    }

    if (name) {
      sql += ` AND name ILIKE $${params.length + 1}`;
      params.push(`%${name}%`);
    }

    sql += " LIMIT 10";
    const res = await query(sql, params);
    return res.rows;
  },

  /**
   * Build RAG Context string from retrieval results
   */
  buildContextString(results, type = "semantic") {
    if (!results || results.length === 0) return "";

    if (type === "semantic") {
      return results
        .map(
          (r) =>
            `--- Extract from ${r.metadata?.url || "site"} ---\n${r.content}`,
        )
        .join("\n\n");
    }

    if (type === "product") {
      return results
        .map(
          (r) =>
            `Product: ${r.name}\nPrice: ${r.price || "N/A"}\nCategory: ${r.category || "N/A"}\nURL: ${r.url || ""}`,
        )
        .join("\n\n");
    }

    return "";
  },
};
