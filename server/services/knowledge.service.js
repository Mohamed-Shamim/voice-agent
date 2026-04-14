import { pool, query } from "../api/db.js";
import { logger } from "../utils/logger.js";

export const KnowledgeService = {
  /**
   * Save chunks with embeddings to pgvector
   */
  async saveChunks(siteId, chunksWithEmbeddings) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const item of chunksWithEmbeddings) {
        const { content, metadata, embedding } = item;
        const vectorString = `[${embedding.join(",")}]`;
        await client.query(
          `INSERT INTO public.website_chunks (site_id, content, metadata, embedding)
           VALUES ($1, $2, $3, $4)`,
          [siteId, content, JSON.stringify(metadata || {}), vectorString],
        );
      }
      await client.query("COMMIT");
      logger.debug(
        `[Knowledge] Saved ${chunksWithEmbeddings.length} chunks for site ${siteId}`,
      );
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Save structured JSON-LD data (products, FAQs)
   */
  async saveStructuredData(siteId, items) {
    for (const item of items) {
      const type = (item["@type"] || "").toLowerCase();

      if (type === "product" || type.includes("product")) {
        const name = item.name || "";
        const category = item.category || "";
        const url = item.url || "";
        const imageUrl = item.image || item.image_url || "";
        const price = item.offers?.price
          ? `${item.offers.priceCurrency || ""} ${item.offers.price}`.trim()
          : null;

        if (name) {
          await query(
            `INSERT INTO public.products (site_id, name, price, category, url, image_url, metadata)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT DO NOTHING`,
            [
              siteId,
              name,
              price,
              category,
              url,
              imageUrl,
              JSON.stringify(item),
            ],
          );
        }
      } else if (type === "faqpage") {
        const questions = item.mainEntity || [];
        for (const q of questions) {
          if (q.name && q.acceptedAnswer?.text) {
            await query(
              `INSERT INTO public.faqs (site_id, question, answer) VALUES ($1, $2, $3)
               ON CONFLICT DO NOTHING`,
              [siteId, q.name, q.acceptedAnswer.text],
            );
          }
        }
      }
    }
  },

  /**
   * Semantic vector search — returns top K most relevant chunks.
   */
  async searchSimilarChunks(vector, siteId, limit = 4) {
    const vectorString = `[${vector.join(",")}]`;
    const res = await query(
      `SELECT content, metadata, 1 - (embedding <=> $1) AS similarity
       FROM public.website_chunks
       WHERE site_id = $2
       ORDER BY embedding <=> $1 ASC
       LIMIT $3`,
      [vectorString, siteId, limit],
    );
    return res.rows;
  },

  /**
   * Smart Product Search — ranked by name/category relevance.
   * Returns top 5, ordered: exact name match → category match → newest.
   */
  async searchProducts(siteId, category = null, name = null) {
    const params = [siteId];
    let sql = `
      SELECT *,
        (CASE WHEN name    ILIKE $${params.length + 1} THEN 3 ELSE 0 END +
         CASE WHEN category ILIKE $${params.length + 2} THEN 1 ELSE 0 END) AS relevance_score
      FROM public.products
      WHERE site_id = $1
    `;

    const namePat = `%${name || ""}%`;
    const catPat = `%${category || ""}%`;
    params.push(namePat, catPat);

    if (category) {
      sql += ` AND category ILIKE $${params.length + 1}`;
      params.push(catPat);
    }
    if (name) {
      sql += ` AND name ILIKE $${params.length + 1}`;
      params.push(namePat);
    }

    sql += ` ORDER BY relevance_score DESC, created_at DESC LIMIT 5`;

    const res = await query(sql, params);
    return res.rows;
  },

  /**
   * Build RAG context string from retrieval results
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
