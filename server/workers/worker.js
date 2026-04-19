import { pool } from "../api/db.js";
import { crawlPage } from "../services/crawler.js";
import { chunkPageData } from "../services/chunker.js";
import { createEmbeddingsBatch } from "../services/embedding.js";
import { KnowledgeService } from "../services/knowledge.service.js";
import { logger } from "../utils/logger.js";

// ── Crawl limits ─────────────────────────────────────────────────────────────
const MAX_PAGES = 20;
const TIMEOUT_MS = 10_000;

// URLs that pollute the AI knowledge base — skip them
const SKIP_PATTERNS = [
  /\/login/i,
  /\/signin/i,
  /\/signup/i,
  /\/cart/i,
  /\/checkout/i,
  /\/admin/i,
  /\/dashboard/i,
  /\/account/i,
  /\/profile/i,
  /\/orders/i,
  /\/wishlist/i,
];

function shouldSkipUrl(url) {
  return SKIP_PATTERNS.some((pattern) => pattern.test(url));
}

/** Reject a promise after `ms` milliseconds */
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Crawl timed out after ${ms}ms`)), ms),
    ),
  ]);
}

// ── In-Memory Queue ──────────────────────────────────────────────────────────
const crawlQueue = [];
let isProcessing = false;

/**
 * Add a site to the crawl queue
 */
export function enqueueCrawlJob(siteId, url) {
  if (shouldSkipUrl(url)) {
    logger.warn(`[Worker] Skipping URL (matches skip pattern): ${url}`);
    return;
  }
  crawlQueue.push({ siteId, url });
  logger.info(
    `[Worker] Enqueued crawl job for ${url}. Queue size: ${crawlQueue.length}`,
  );
  processQueue();
}

/**
 * Process the queue sequentially
 */
async function processQueue() {
  if (isProcessing || crawlQueue.length === 0) return;
  isProcessing = true;

  while (crawlQueue.length > 0) {
    const job = crawlQueue.shift();
    await handleCrawlJob(job.siteId, job.url);
  }

  isProcessing = false;
  logger.info("[Worker] Queue empty.");
}

async function handleCrawlJob(siteId, rootUrl) {
  logger.info(`[Worker] Starting crawl: site=${siteId} url=${rootUrl}`);

  try {
    // Mark as crawling
    await pool.query(
      "UPDATE public.websites SET status = $1, pages_crawled = 0 WHERE id = $2",
      ["crawling", siteId],
    );

    // Crawl root page with timeout — fallback to fast mode if Puppeteer times out
    let pageData;
    try {
      pageData = await withTimeout(crawlPage(rootUrl), TIMEOUT_MS);
    } catch (timeoutErr) {
      logger.warn(
        `[Worker] Puppeteer timed out for ${rootUrl}. Falling back to fast mode.`,
      );
      // crawlPage() internally tries fast mode first anyway; re-call with a fresh signal
      const { default: axios } = await import("axios");
      const { cleanHtml } = await import("../services/cleaner.js");
      try {
        const response = await axios.get(rootUrl, {
          headers: { "User-Agent": "Mozilla/5.0" },
          timeout: 8000,
        });
        pageData = cleanHtml(response.data, rootUrl);
      } catch {
        pageData = null;
      }
    }

    if (!pageData) {
      throw new Error(`Failed to extract usable data from ${rootUrl}`);
    }

    let totalPagesProcessed = 0;

    // ── Process root page ────────────────────────────────────────────────────
    await processPage(siteId, rootUrl, pageData);
    totalPagesProcessed++;
    await updatePageCount(siteId, totalPagesProcessed);

    // ── Crawl discovered internal links (up to MAX_PAGES) ───────────────────
    const internalLinks = (pageData.links || []).filter((link) => {
      if (!link || typeof link !== "string") return false;
      if (shouldSkipUrl(link)) return false;
      try {
        const linkUrl = new URL(link);
        const rootHost = new URL(rootUrl).host;
        return linkUrl.host === rootHost;
      } catch {
        return false;
      }
    });

    logger.info(
      `[Worker] Found ${internalLinks.length} eligible internal links on ${rootUrl}`,
    );

    for (const link of internalLinks) {
      if (totalPagesProcessed >= MAX_PAGES) {
        logger.info(
          `[Worker] Reached MAX_PAGES (${MAX_PAGES}). Stopping crawl.`,
        );
        break;
      }
      try {
        let subPageData;
        try {
          subPageData = await withTimeout(crawlPage(link), TIMEOUT_MS);
        } catch {
          logger.warn(`[Worker] Timeout on sub-page: ${link} — skipping`);
          continue;
        }
        if (!subPageData) continue;

        await processPage(siteId, link, subPageData);
        totalPagesProcessed++;
        await updatePageCount(siteId, totalPagesProcessed);
        logger.info(
          `[Worker] Processed ${totalPagesProcessed}/${MAX_PAGES}: ${link}`,
        );
      } catch (subErr) {
        logger.warn(`[Worker] Failed sub-page ${link}: ${subErr.message}`);
      }
    }

    // Mark ready
    await pool.query("UPDATE public.websites SET status = $1 WHERE id = $2", [
      "ready",
      siteId,
    ]);
    logger.info(
      `[Worker] ✅ Crawl complete: ${rootUrl} (${totalPagesProcessed} pages)`,
    );
  } catch (err) {
    logger.error({ err }, `[Worker] ❌ Crawl failed for ${siteId}`);
    await pool.query("UPDATE public.websites SET status = $1 WHERE id = $2", [
      "failed",
      siteId,
    ]);
  }
}

/** Process and embed a single page */
async function processPage(siteId, url, pageData) {
  // Save structured data (products, FAQs)
  if (pageData.structuredData?.length > 0) {
    await KnowledgeService.saveStructuredData(siteId, pageData.structuredData);
  }

  // Chunk + embed text content
  const chunks = chunkPageData(pageData);
  if (chunks.length === 0) return;

  const texts = chunks.map((c) => c.content);
  const embeddings = await createEmbeddingsBatch(texts);
  const chunksWithEmbeddings = chunks.map((chunk, i) => ({
    ...chunk,
    embedding: embeddings[i],
  }));

  await KnowledgeService.saveChunks(siteId, chunksWithEmbeddings);
  logger.debug(`[Worker] ${chunks.length} chunks saved for ${url}`);
}

/** Increment pages_crawled counter in DB */
async function updatePageCount(siteId, count) {
  await pool.query(
    "UPDATE public.websites SET pages_crawled = $1 WHERE id = $2",
    [count, siteId],
  );
}
