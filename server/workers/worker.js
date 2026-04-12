import { pool } from '../api/db.js';
import { crawlPage } from '../services/crawler.js';
import { chunkPageData } from '../services/chunker.js';
import { createEmbeddingsBatch } from '../services/embedding.js';
import { KnowledgeService } from '../services/knowledge.service.js';

// In-Memory Queue for MVP
const crawlQueue = [];
let isProcessing = false;

/**
 * Add a site to the crawl queue
 */
export function enqueueCrawlJob(siteId, url) {
  crawlQueue.push({ siteId, url });
  console.log(`[Worker] Enqueued crawl job for ${url}. Queue size: ${crawlQueue.length}`);
  processQueue(); // Fire and forget
}

/**
 * Process the queue asynchronously
 */
async function processQueue() {
  if (isProcessing || crawlQueue.length === 0) return;
  isProcessing = true;

  while (crawlQueue.length > 0) {
    const job = crawlQueue.shift();
    await handleCrawlJob(job.siteId, job.url);
  }

  isProcessing = false;
  console.log('[Worker] Queue is empty.');
}

async function handleCrawlJob(siteId, rootUrl) {
  try {
    console.log(`[Worker] Starting crawl job for site ${siteId} -> ${rootUrl}`);

    // Update status
    await pool.query('UPDATE websites SET status = $1 WHERE id = $2', ['crawling', siteId]);

    // 1. Crawl the root url (Hybrid mode)
    const pageData = await crawlPage(rootUrl);

    if (!pageData) {
      throw new Error(`Failed to extract any usable data from ${rootUrl}`);
    }

    // 2. Save structured data (if any was found)
    if (pageData.structuredData && pageData.structuredData.length > 0) {
        console.log(`[Worker] Discovered ${pageData.structuredData.length} structured items.`);
        await KnowledgeService.saveStructuredData(siteId, pageData.structuredData);
    }

    // 3. Chunk text content
    const chunks = chunkPageData(pageData);
    console.log(`[Worker] Generated ${chunks.length} chunks from ${rootUrl}`);

    if (chunks.length > 0) {
        // 4. Generate embeddings
        const texts = chunks.map(c => c.content);
        console.log(`[Worker] Requesting OpenAI embeddings for chunks...`);
        const embeddings = await createEmbeddingsBatch(texts);

        // Attach embeddings to chunks
        const chunksWithEmbeddings = chunks.map((chunk, i) => ({
            ...chunk,
            embedding: embeddings[i]
        }));

        // 5. Store in vector DB
        console.log(`[Worker] Saving vectors to Database...`);
        await KnowledgeService.saveChunks(siteId, chunksWithEmbeddings);
    }

    // 6. Finish
    await pool.query('UPDATE websites SET status = $1 WHERE id = $2', ['ready', siteId]);
    console.log(`[Worker] ✅ Site ${rootUrl} is now fully processed and ready.`);

  } catch (error) {
    console.error(`[Worker] ❌ Job failed for site ${siteId}:`, error.message);
    await pool.query('UPDATE websites SET status = $1 WHERE id = $2', ['failed', siteId]);
  }
}
