import express from 'express';
import { KnowledgeService } from '../services/knowledge.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/products/search?siteId=&q=&category=
 *
 * REST fallback for product search in non-voice contexts (e.g. text chat, dashboard).
 * Rate limited in server.js (20 req/min).
 */
router.get('/products/search', async (req, res) => {
  const { siteId, q, category } = req.query;

  if (!siteId) {
    return res.status(400).json({ error: 'siteId is required.' });
  }

  try {
    const products = await KnowledgeService.searchProducts(siteId, category || null, q || null);
    logger.info(`[Products] Search: siteId=${siteId} q="${q}" → ${products.length} results`);
    return res.json({ products });
  } catch (err) {
    logger.error({ err }, '[Products] Search failed');
    return res.status(500).json({ error: 'Product search failed.' });
  }
});

export default router;
