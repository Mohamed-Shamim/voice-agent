import express from 'express';
import { randomBytes } from 'crypto';
import { pool } from '../api/db.js';
import { enqueueCrawlJob } from '../workers/worker.js';

const router = express.Router();

/**
 * Normalize URL helps avoid duplicate http/https variations and trailing slashes.
 */
function normalizeUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return `${url.protocol}//${url.hostname}${url.pathname === '/' ? '' : url.pathname}`;
  } catch (e) {
    return rawUrl;
  }
}

/**
 * Register a new website to the "Auto Website Brain"
 * POST /api/brain/register-site
 * Body: { url: "https://example.com" }
 */
router.post('/register-site', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required.' });

    // Ensure it's authentic or link it to user
    const userId = req.user?.id || 'demo_user'; // If you're using authenticateToken, req.user will be present
    
    const domain = normalizeUrl(url);
    const siteId = `site_${randomBytes(6).toString('hex')}`;

    // Insert into websites
    await pool.query(
      `INSERT INTO websites (id, domain, user_id, status)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (domain, user_id) 
       DO UPDATE SET status = 'pending'
       RETURNING id`,
      [siteId, domain, userId, 'pending']
    );

    // Retrieve the actual ID (in case of conflict update)
    const result = await pool.query('SELECT id FROM websites WHERE domain = $1 AND user_id = $2', [domain, userId]);
    const actualSiteId = result.rows[0].id;

    // Enqueue the job
    enqueueCrawlJob(actualSiteId, domain);

    res.json({ message: 'Site registered and crawl enqueued.', siteId: actualSiteId, domain });
  } catch (error) {
    console.error('[BrainRoute] Error registering site:', error.message);
    res.status(500).json({ error: 'Failed to register site.' });
  }
});

/**
 * Get site processing status
 * GET /api/brain/status/:siteId
 */
router.get('/status/:siteId', async (req, res) => {
  try {
    const result = await pool.query('SELECT status FROM websites WHERE id = $1', [req.params.siteId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Site not found.' });
    
    res.json({ status: result.rows[0].status });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch status.' });
  }
});

export default router;
