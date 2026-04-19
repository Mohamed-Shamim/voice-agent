import express from 'express';
import jwt from 'jsonwebtoken';
import axios from 'axios';
import { pool } from '../api/db.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// ── Voice catalog (static, provider-sourced) ────────────────────────────────
export const VOICE_CATALOG = [
  { id: 'aura-2-thalia-en',        name: 'Thalia',    gender: 'female', provider: 'deepgram',    locale: 'en-US' },
  { id: 'aura-2-orion-en',         name: 'Orion',     gender: 'male',   provider: 'deepgram',    locale: 'en-US' },
  { id: 'aura-2-luna-en',          name: 'Luna',      gender: 'female', provider: 'deepgram',    locale: 'en-US' },
  { id: 'aura-2-arcas-en',         name: 'Arcas',     gender: 'male',   provider: 'deepgram',    locale: 'en-US' },
  { id: 'aura-2-stella-en',        name: 'Stella',    gender: 'female', provider: 'deepgram',    locale: 'en-US' },
  { id: 'EXAVITQu4vr4xnSDxMaL',   name: 'Sarah',     gender: 'female', provider: 'elevenlabs',  locale: 'en-US' },
  { id: 'TX3LPaxmHKxFdv7VOQHJ',   name: 'Liam',      gender: 'male',   provider: 'elevenlabs',  locale: 'en-US' },
  { id: 'XB0fDUnXU5powFXDhCwa',   name: 'Charlotte', gender: 'female', provider: 'elevenlabs',  locale: 'en-US' },
];

// ── Preview cache (LRU-style Map) ────────────────────────────────────────────
const previewCache = new Map(); // key → { buffer, contentType, ts }
const CACHE_MAX    = 50;
const CACHE_TTL    = 60 * 60 * 1000; // 1 hour

function getCacheKey(voiceId, text) {
  return `${voiceId}_${Buffer.from(text).toString('base64').slice(0, 32)}`;
}

function getFromCache(key) {
  const entry = previewCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) {
    previewCache.delete(key);
    return null;
  }
  return entry;
}

function setInCache(key, buffer, contentType) {
  // Evict oldest entry if at capacity
  if (previewCache.size >= CACHE_MAX) {
    const firstKey = previewCache.keys().next().value;
    previewCache.delete(firstKey);
  }
  previewCache.set(key, { buffer, contentType, ts: Date.now() });
}

// ── Daily IP quota (in-memory, resets each calendar day) ────────────────────
const dailyQuotas  = new Map(); // ip → { count, date }
const DAILY_MAX    = 100;

function checkDailyQuota(ip) {
  const today = new Date().toDateString();
  let entry   = dailyQuotas.get(ip) || { count: 0, date: today };
  if (entry.date !== today) entry = { count: 0, date: today }; // reset
  if (entry.count >= DAILY_MAX) return false;
  entry.count++;
  dailyQuotas.set(ip, entry);
  return true;
}

// ── GET /api/voices ─────────────────────────────────────────────────────────
router.get('/voices', (_req, res) => {
  res.json({ voices: VOICE_CATALOG });
});

// ── POST /api/voice/preview ──────────────────────────────────────────────────
// Rate-limited in server.js (10/min). Daily quota enforced here (100/day/IP).
router.post('/voice/preview', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';

  // 1. Daily quota check
  if (!checkDailyQuota(ip)) {
    return res.status(429).json({ error: 'Daily preview limit reached. Try again tomorrow.' });
  }

  const { text, voiceId, provider } = req.body;

  // 2. Input validation
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'text is required and must be a string.' });
  }
  if (text.length > 200) {
    return res.status(400).json({ error: 'text must be 200 characters or fewer.' });
  }
  if (!voiceId || !provider) {
    return res.status(400).json({ error: 'voiceId and provider are required.' });
  }
  if (!['deepgram', 'elevenlabs'].includes(provider)) {
    return res.status(400).json({ error: 'provider must be "deepgram" or "elevenlabs".' });
  }

  // 3. Cache hit?
  const cacheKey = getCacheKey(voiceId, text);
  const cached   = getFromCache(cacheKey);
  if (cached) {
    logger.debug(`[Voices] Cache hit: ${cacheKey}`);
    res.set('Content-Type', cached.contentType);
    res.set('X-Cache', 'HIT');
    return res.send(cached.buffer);
  }

  // 4. Fetch from provider
  try {
    let audioBuffer, contentType;

    if (provider === 'deepgram') {
      const apiKey = process.env.DEEPGRAM_API_KEY_Voice;
      if (!apiKey) throw new Error('DEEPGRAM_API_KEY_Voice not set.');
      const response = await axios.post(
        `https://api.deepgram.com/v1/speak?model=${voiceId}`,
        { text },
        {
          headers: {
            Authorization: `Token ${apiKey}`,
            'Content-Type': 'application/json',
          },
          responseType: 'arraybuffer',
          timeout: 10_000,
        }
      );
      audioBuffer  = Buffer.from(response.data);
      contentType  = 'audio/wav';

    } else if (provider === 'elevenlabs') {
      const apiKey = process.env.ELEVENLABS_API_KEY;
      if (!apiKey) throw new Error('ELEVENLABS_API_KEY not set.');
      const response = await axios.post(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        { text, model_id: 'eleven_turbo_v2_5' },
        {
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
          },
          responseType: 'arraybuffer',
          timeout: 10_000,
        }
      );
      audioBuffer  = Buffer.from(response.data);
      contentType  = 'audio/mpeg';
    }

    // 5. Cache result
    setInCache(cacheKey, audioBuffer, contentType);

    logger.info(`[Voices] Preview generated: ${provider}/${voiceId}`);
    res.set('Content-Type', contentType);
    res.set('X-Cache', 'MISS');
    return res.send(audioBuffer);

  } catch (err) {
    logger.error({ err }, '[Voices] Preview failed');
    return res.status(502).json({ error: 'Failed to generate voice preview. Try again.' });
  }
});

export default router;
