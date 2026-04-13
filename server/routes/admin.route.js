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

const router = express.Router();

// Apply auth to all admin routes
router.use(verifyToken);

// ── API Keys ─────────────────────────────────────────────────────────────

router.get('/keys', async (req, res) => {
  try {
    const keys = await listApiKeys(req.userId);
    res.json({ keys });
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

router.get('/keys/count', async (req, res) => {
  try {
    const keys = await listApiKeys(req.userId);
    res.json({ activeKeys: keys.filter(k => k.active).length });
  } catch (err) {
    res.status(500).json({ error: err.message });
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

// ── Agents ───────────────────────────────────────────────────────────────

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

export default router;
