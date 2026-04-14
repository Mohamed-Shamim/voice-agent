import express from 'express';
import { randomBytes } from 'crypto';
import { pool } from '../api/db.js';
import { enqueueCrawlJob } from '../workers/worker.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// ── All brain routes require authentication ──────────────────────────────────
router.use(verifyToken);

/**
 * Normalize URL — strip trailing slash, normalise protocol.
 */
function normalizeUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return `${url.protocol}//${url.host}${url.pathname === '/' ? '' : url.pathname}`;
  } catch {
    return rawUrl;
  }
}

/**
 * POST /api/brain/register-site
 * Body: { url, agentId? }
 *
 * Registers a website and queues a crawl job.
 * Multi-tenant: all records scoped to req.userId.
 */
router.post('/register-site', async (req, res) => {
  try {
    const userId = req.userId; // guaranteed by verifyToken
    const { url, agentId } = req.body;

    if (!url) return res.status(400).json({ error: 'URL is required.' });

    // Validate agentId belongs to this user (if provided)
    if (agentId) {
      const agentCheck = await pool.query(
        'SELECT id FROM public.agents WHERE id = $1 AND user_id = $2',
        [agentId, userId]
      );
      if (agentCheck.rowCount === 0) {
        return res.status(403).json({ error: 'Agent not found or not owned by you.' });
      }
    }

    const domain   = normalizeUrl(url);
    const siteId   = `site_${randomBytes(6).toString('hex')}`;

    // Insert (or reset existing) — scoped to this user
    await pool.query(
      `INSERT INTO public.websites (id, domain, user_id, agent_id, status, pages_crawled)
       VALUES ($1, $2, $3, $4, 'pending', 0)
       ON CONFLICT (domain, user_id)
       DO UPDATE SET status = 'pending', pages_crawled = 0, agent_id = EXCLUDED.agent_id`,
      [siteId, domain, userId, agentId || null]
    );

    // Retrieve the canonical ID (may differ if conflict resolved to existing row)
    const result = await pool.query(
      'SELECT id FROM public.websites WHERE domain = $1 AND user_id = $2',
      [domain, userId]
    );
    const actualSiteId = result.rows[0].id;

    // Enqueue crawl
    enqueueCrawlJob(actualSiteId, domain);

    logger.info(`[Brain] Site registered: ${domain} (${actualSiteId}) user=${userId}`);
    res.json({ message: 'Site registered. Crawl started.', siteId: actualSiteId, domain });

  } catch (err) {
    logger.error({ err }, '[Brain] register-site failed');
    res.status(500).json({ error: 'Failed to register site.' });
  }
});

/**
 * GET /api/brain/status/:siteId
 * Returns status + pages_crawled for the site.
 * Multi-tenant: user_id check applied.
 */
router.get('/status/:siteId', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT status, pages_crawled FROM public.websites WHERE id = $1 AND user_id = $2',
      [req.params.siteId, req.userId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Site not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    logger.error({ err }, '[Brain] status check failed');
    res.status(500).json({ error: 'Failed to fetch status.' });
  }
});

/**
 * GET /api/brain/sites?agentId=
 * List all sites for the current user, optionally filtered by agentId.
 */
router.get('/sites', async (req, res) => {
  try {
    const { agentId } = req.query;
    let sql    = 'SELECT id, domain, agent_id, status, pages_crawled, created_at FROM public.websites WHERE user_id = $1';
    const params = [req.userId];

    if (agentId) {
      // Verify agent belongs to user
      const agentCheck = await pool.query(
        'SELECT id FROM public.agents WHERE id = $1 AND user_id = $2',
        [agentId, req.userId]
      );
      if (agentCheck.rowCount === 0) {
        return res.status(403).json({ error: 'Agent not found or not owned by you.' });
      }
      sql += ` AND agent_id = $${params.length + 1}`;
      params.push(agentId);
    }

    sql += ' ORDER BY created_at DESC';
    const result = await pool.query(sql, params);
    res.json({ sites: result.rows });
  } catch (err) {
    logger.error({ err }, '[Brain] list sites failed');
    res.status(500).json({ error: 'Failed to list sites.' });
  }
});

/**
 * DELETE /api/brain/sites/:siteId
 * Delete a site (cascades to website_chunks, products, faqs).
 * Multi-tenant: user_id check applied.
 */
router.delete('/sites/:siteId', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM public.websites WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.siteId, req.userId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Site not found or not owned by you.' });
    }
    logger.info(`[Brain] Site deleted: ${req.params.siteId} by user=${req.userId}`);
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, '[Brain] delete site failed');
    res.status(500).json({ error: 'Failed to delete site.' });
  }
});

export default router;
