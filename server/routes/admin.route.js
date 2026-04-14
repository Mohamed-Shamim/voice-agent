import express from 'express';
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
} from "../api/keyManager.js";
import {
  createAgent,
  listAgents,
  getAgent,
  deleteAgent,
  updateAgent,
} from "../api/agentManager.js";
import { verifyToken } from '../middleware/authMiddleware.js';
import { query } from '../api/db.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Apply auth to all admin routes
router.use(verifyToken);

// ── API Keys ──────────────────────────────────────────────────────────────────

router.get('/keys', async (req, res) => {
  try {
    const keys = await listApiKeys(req.userId);
    res.json({ keys });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/keys/count', async (req, res) => {
  try {
    const keys = await listApiKeys(req.userId);
    res.json({ activeKeys: keys.filter(k => k.active).length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/keys', async (req, res) => {
  try {
    const key = await createApiKey(req.userId, req.body);
    res.status(201).json({ success: true, ...key });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/keys/:id', async (req, res) => {
  try {
    const ok = await revokeApiKey(req.userId, req.params.id);
    if (ok) res.json({ success: true });
    else res.status(404).json({ error: "Key not found" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Agents ────────────────────────────────────────────────────────────────────

router.get('/agents', async (req, res) => {
  try {
    const agents = await listAgents(req.userId);
    res.json({ agents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/agents/:id', async (req, res) => {
  try {
    const agent = await getAgent(req.userId, req.params.id);
    if (agent) res.json({ agent });
    else res.status(404).json({ error: "Agent not found" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/agents', async (req, res) => {
  try {
    const agent = await createAgent(req.userId, req.body);
    res.status(201).json({ success: true, agent });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/agents/:id', async (req, res) => {
  try {
    const agent = await updateAgent(req.userId, req.params.id, req.body);
    if (agent) res.json({ success: true, agent });
    else res.status(404).json({ error: "Agent not found" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/agents/:id', async (req, res) => {
  try {
    const ok = await deleteAgent(req.userId, req.params.id);
    if (ok) res.json({ success: true });
    else res.status(404).json({ error: "Agent not found" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Analytics ─────────────────────────────────────────────────────────────────

/**
 * GET /api/analytics/summary?agentId=
 *
 * Returns conversation counts, event breakdown, and a conversion score.
 * Auth: verifyToken (user must own the agent).
 */
router.get('/analytics/summary', async (req, res) => {
  const { agentId } = req.query;

  if (!agentId) return res.status(400).json({ error: 'agentId is required.' });

  try {
    // Verify agent belongs to this user (multi-tenant isolation)
    const agent = await getAgent(req.userId, agentId);
    if (!agent) return res.status(404).json({ error: 'Agent not found.' });

    // Parallel queries for speed
    const [convRow, evtRows] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::INT AS total,
           COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '7 days')::INT AS last_7_days,
           AVG(duration_seconds)::INT AS avg_duration_seconds,
           AVG(messages_count)::NUMERIC(5,1) AS avg_messages
         FROM public.conversations
         WHERE agent_id = $1`,
        [agentId]
      ),
      query(
        `SELECT type, COUNT(*)::INT AS count
         FROM public.events
         WHERE agent_id = $1
         GROUP BY type
         ORDER BY count DESC`,
        [agentId]
      ),
    ]);

    const stats   = convRow.rows[0];
    const byType  = Object.fromEntries(evtRows.rows.map(r => [r.type, r.count]));
    const totalConvs = Math.max(stats.total, 1);

    // Conversion score: weighted sum of high-value events per conversation
    const conversionScore = Math.round(
      ((byType.product_search  || 0) * 2  +
       (byType.product_click   || 0) * 3  +
       (byType.human_handoff   || 0) * 1) /
      totalConvs * 10
    );

    logger.info(`[Admin] Analytics summary requested for agent ${agentId}`);

    res.json({
      conversations: {
        total:                stats.total,
        last_7_days:          stats.last_7_days,
        avg_duration_seconds: stats.avg_duration_seconds,
        avg_messages:         Number(stats.avg_messages),
      },
      events: {
        total:   evtRows.rows.reduce((sum, r) => sum + r.count, 0),
        by_type: byType,
      },
      conversionScore,
      agent: { id: agent.id, name: agent.name },
    });

  } catch (err) {
    logger.error({ err }, '[Admin] Analytics summary failed');
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});

export default router;
