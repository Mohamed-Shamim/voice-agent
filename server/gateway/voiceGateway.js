import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { VoiceOrchestrator } from '../orchestrator/voiceOrchestrator.js';
import { PROVIDERS, DEFAULTS } from '../adapters/registry.js';
import { Analytics } from '../services/analytics.service.js';
import { logger } from '../utils/logger.js';

// ── IP connection throttle ───────────────────────────────────────────────────
const connectionsPerIP = new Map(); // ip → count
const MAX_CONNECTIONS_PER_IP = 3;

// PING interval (ms) — keeps mobile connections alive
const HEARTBEAT_INTERVAL = 20_000;

export function setupVoiceGateway(server) {
  const wss = new WebSocketServer({ server, path: '/voice' });
  const authEnabled = process.env.AUTH_DISABLED !== 'true';

  wss.on('connection', async (ws, req) => {
    const ip = req.socket.remoteAddress || 'unknown';
    const clientId = `${ip}:${req.socket.remotePort}`;
    const url = new URL(req.url, 'ws://localhost');

    // ── 1. IP connection limit ───────────────────────────────────────────────
    const currentConns = connectionsPerIP.get(ip) || 0;
    if (currentConns >= MAX_CONNECTIONS_PER_IP) {
      logger.warn(`[Gateway] Too many connections from ${ip} (${currentConns})`);
      ws.close(4429, 'Too many connections from this IP');
      return;
    }
    connectionsPerIP.set(ip, currentConns + 1);
    logger.info(`[Gateway] Connected: ${clientId} (${currentConns + 1}/${MAX_CONNECTIONS_PER_IP} from this IP)`);

    // ── 2. JWT / Token Auth ──────────────────────────────────────────────────
    let agentId = null;
    let tokenScope = 'user';

    if (authEnabled) {
      const token = url.searchParams.get('token') || '';

      let decoded = null;

      // Try user token first (standard JWT_SECRET)
      try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
        tokenScope = 'user';
        req.userId = decoded.userId || decoded.id;
        logger.info(`[Gateway] ✅ User token accepted: ${clientId} (userId: ${req.userId})`);
      } catch {
        // Try widget token (WIDGET_JWT_SECRET)
        try {
          decoded = jwt.verify(token, process.env.WIDGET_JWT_SECRET);
          if (decoded.scope !== 'widget') throw new Error('Invalid scope');
          tokenScope = 'widget';
          agentId = decoded.agentId;
          logger.info(`[Gateway] ✅ Widget token accepted: ${clientId} (agentId: ${agentId})`);
        } catch (err) {
          logger.warn(`[Gateway] ❌ Auth failed for ${clientId}: ${err.message}`);
          ws.close(4401, 'Unauthorized');
          connectionsPerIP.set(ip, Math.max(0, (connectionsPerIP.get(ip) || 1) - 1));
          return;
        }
      }

      // Extract agentId from widget token if present
      if (decoded?.agentId) agentId = decoded.agentId;
    } else {
      logger.warn(`[Gateway] ⚠️ Auth disabled. Client connected: ${clientId}`);
    }

    // ── 3. Provider config from URL params ───────────────────────────────────
    const config = {
      stt:      url.searchParams.get('stt')      || DEFAULTS.stt,
      llm:      url.searchParams.get('llm')      || DEFAULTS.llm,
      tts:      url.searchParams.get('tts')      || DEFAULTS.tts,
      greeting: url.searchParams.get('greeting') || '',
      siteId:   url.searchParams.get('siteId')   || null,
      agentId,
    };

    // ── 4. Analytics: start conversation ────────────────────────────────────
    const sessionToken = `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const conversationId = await Analytics.startConversation(
      agentId || 'anonymous',
      config.siteId,
      sessionToken
    );
    let messageCount = 0;

    // ── 5. Boot orchestrator ─────────────────────────────────────────────────
    const orchestrator = new VoiceOrchestrator(ws, config, conversationId);

    ws.send(JSON.stringify({
      type: 'CONNECTED',
      message: 'Voice backend ready.',
      providers: {
        stt: Object.keys(PROVIDERS.stt),
        llm: Object.keys(PROVIDERS.llm),
        tts: Object.keys(PROVIDERS.tts),
      },
      active: config,
    }));

    // ── 6. PING/PONG heartbeat (prevents mobile disconnects) ─────────────────
    const heartbeat = setInterval(() => {
      if (ws.readyState === ws.OPEN) {
        ws.ping();
      }
    }, HEARTBEAT_INTERVAL);

    ws.on('pong', () => {
      // Connection is alive — no action needed
    });

    // ── 7. Incoming messages ─────────────────────────────────────────────────
    ws.on('message', (message, isBinary) => {
      if (isBinary) {
        orchestrator.handleIncomingAudio(message);
        return;
      }
      try {
        const data = JSON.parse(message.toString());
        switch (data.type) {
          case 'PING':
            ws.send(JSON.stringify({ type: 'PONG', t: Date.now() }));
            break;
          case 'SET_PROVIDER':
            logger.info('[Gateway] SET_PROVIDER:', data.providers);
            orchestrator.setProviders(data.providers || {});
            break;
          case 'CONTEXT_TRIGGER':
            logger.info(`[Gateway] CONTEXT_TRIGGER: ${data.trigger}`);
            if (data.trigger) orchestrator.handleTrigger(data.trigger);
            break;
          case 'USER_MESSAGE':
            messageCount++;
            break;
          default:
            logger.debug('[Gateway] Unknown command:', data.type);
        }
      } catch (err) {
        logger.warn('[Gateway] Message parse error:', err.message);
      }
    });

    // ── 8. Disconnect ────────────────────────────────────────────────────────
    ws.on('close', async (code) => {
      logger.info(`[Gateway] Disconnected: ${clientId} (code ${code})`);
      clearInterval(heartbeat);
      orchestrator.cleanup();

      // Decrement IP connection counter
      const count = connectionsPerIP.get(ip) || 1;
      connectionsPerIP.set(ip, Math.max(0, count - 1));

      // Analytics: end conversation
      await Analytics.endConversation(conversationId, messageCount);
    });

    ws.on('error', (err) => {
      logger.error({ err }, `[Gateway] WS error for ${clientId}`);
      clearInterval(heartbeat);
      orchestrator.cleanup();
    });
  });

  logger.info(`[Gateway] WebSocket ready at /voice (auth: ${authEnabled ? 'ON' : 'OFF'})`);
}
