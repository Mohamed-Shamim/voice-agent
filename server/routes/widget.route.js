import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../api/db.js';
import { logger } from '../utils/logger.js';
import { VamiSessionService } from '../services/session.service.js';
import { VamiGreetingPredictor } from '../services/greeting.service.js';
import { TTSStream } from '../services/ttsStream.js';

const router = express.Router();

/**
 * POST /api/widget/token
 * Securely issue a short-lived widget JWT using an API Key.
 */
router.post('/widget/token', async (req, res) => {
  const { apiKey, agentId } = req.body;

  if (!apiKey || !agentId) {
    return res.status(400).json({ error: 'apiKey and agentId are required.' });
  }

  try {
    // 1. Verify API Key & Agent linkage
    // Join agents with api_keys to verify the token.
    const agentResult = await pool.query(
      `SELECT a.id, a.allowed_domain, a.voice_id, a.voice_provider
       FROM public.agents a
       JOIN public.api_keys k ON a.user_id = k.user_id
       WHERE a.id = $1 AND k.key_hash = $2 AND k.active = true`,
      [agentId, apiKey]
    );

    if (agentResult.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid API Key or Agent ID.' });
    }

    const agent = agentResult.rows[0];

    // 2. Domain Restriction Check
    const origin = req.headers.origin || req.headers.referer || '';
    if (agent.allowed_domain && process.env.NODE_ENV === 'production') {
       const normalised = origin.replace(/https?:\/\//, '').split('/')[0];
       if (!normalised.includes(agent.allowed_domain)) {
         logger.warn(`[Auth] ❌ Origin rejected: ${origin} (Expected: ${agent.allowed_domain})`);
         return res.status(403).json({ code: 'DOMAIN_NOT_ALLOWED', error: 'Domain not authorized' });
       }
    }

    // 3. Issue short-lived JWT
    const token = jwt.sign(
      { agentId, scope: 'widget', origin: origin || '*' },
      process.env.WIDGET_JWT_SECRET,
      { expiresIn: '15m' }
    );

    return res.json({
      token,
      expiresIn: 900, // 15 min
      wsUrl: process.env.WS_URL || 'ws://localhost:3000'
    });

  } catch (err) {
    logger.error({ err }, '[Auth] Token exchange failed');
    return res.status(500).json({ error: 'Auth failed' });
  }
});

/**
 * POST /api/widget/prewarm
 * Returns predictive greeting + pre-sampled audio.
 */
router.post('/widget/prewarm', async (req, res) => {
  const { agentId, sessionId, signals = {} } = req.body;

  try {
    const session = await VamiSessionService.getOrCreateSession(sessionId, agentId, signals);
    const prediction = await VamiGreetingPredictor.predictGreeting(agentId, signals);

    let audioBase64 = null;
    try {
      const tokens = [{ token: prediction.text }];
      const ttsGen = TTSStream(tokens, new AbortController().signal);
      const chunks = [];
      for await (const event of ttsGen) {
        if (event.type === 'TTS_AUDIO') chunks.push(event.chunk);
      }
      if (chunks.length > 0) audioBase64 = Buffer.concat(chunks).toString('base64');
    } catch (e) {
      logger.warn('[Widget] Prewarm TTS failed');
    }

    return res.json({
      greetingText: prediction.text,
      greetingAudio: audioBase64,
      intent: prediction.intent
    });
  } catch (err) {
    res.status(500).json({ error: 'Prewarm failed' });
  }
});

export default router;
