import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { VoiceOrchestrator } from '../orchestrator/voiceOrchestrator.js';
import { PROVIDERS, DEFAULTS } from '../adapters/registry.js';
import { Analytics } from '../services/analytics.service.js';
import { VamiSessionService } from '../services/session.service.js';
import { logger } from '../utils/logger.js';

// ── IP connection throttle ───────────────────────────────────────────────────
const connectionsPerIP = new Map(); // ip → count
const MAX_CONNECTIONS_PER_IP = 5; // Increased slightly for production robustness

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
    let decoded = null;

    if (authEnabled) {
      let token = url.searchParams.get('token') || '';
      try {
        if (!token) {
          throw new Error('JWT token is missing from connection URL');
        }

        // Elite Debug Hook: Allow "debug" token in development mode
        if (process.env.NODE_ENV === 'development' && token === 'debug') {
          agentId = 'agent_test_debug';
          logger.info(`[Gateway] 💡 Developer 'debug' token accepted for ${clientId}`);
        } else {
          decoded = jwt.verify(token, process.env.WIDGET_JWT_SECRET);
          if (decoded.scope !== 'widget') throw new Error('Invalid scope');
          agentId = decoded.agentId;
          logger.info(`[Gateway] ✅ Token accepted: ${clientId} (agentId: ${agentId})`);
        }
      } catch (err) {
        logger.warn(`[Gateway] ❌ Auth failed for ${clientId}: ${err.message}`);
        ws.close(4401, 'Unauthorized');
        connectionsPerIP.set(ip, Math.max(0, (connectionsPerIP.get(ip) || 1) - 1));
        return;
      }
    }

    // ── 3. Session logic ─────────────────────────────────────────────────────
    const sessionId = url.searchParams.get('sessionId') || `anon_${Date.now()}`;
    const config = {
      stt:      DEFAULTS.stt,
      llm:      DEFAULTS.llm,
      tts:      DEFAULTS.tts,
      agentId,
      sessionId,
    };

    // ── 4. Boot orchestrator ─────────────────────────────────────────────────
    const conversationId = await Analytics.startConversation(agentId, null, sessionId);
    const orchestrator = new VoiceOrchestrator(ws, config, conversationId);

    ws.send(JSON.stringify({
      type: 'CONNECTED',
      message: 'vami Voice Backend ready.',
      active: config,
    }));

    // ── 5. Heartbeat ─────────────────────────────────────────────────────────
    const heartbeat = setInterval(() => {
      if (ws.readyState === ws.OPEN) ws.ping();
    }, HEARTBEAT_INTERVAL);

    // ── 6. Messages ──────────────────────────────────────────────────────────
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
          case 'USER_TEXT':
            // Handle programmable text message injection
            orchestrator.handleTrigger(data.text);
            break;
          case 'AUDIO_METADATA':
            // Elite: Pass energy and noise floor to orchestrator for adaptive trigger
            orchestrator.updateEnvironmentalMetadata(data.payload);
            break;
          case 'BEHAVIOR_HOOK':
            // New hook for passing behavioral signals mid-call
            logger.info('[Gateway] Behavior Hook:', data.payload);
            break;
        }
      } catch (err) {
        logger.warn('[Gateway] Message error:', err.message);
      }
    });

    // ── 7. Cleanup ───────────────────────────────────────────────────────────
    ws.on('close', async (code) => {
      logger.info(`[Gateway] Disconnected: ${clientId} (code ${code})`);
      clearInterval(heartbeat);
      orchestrator.cleanup();
      connectionsPerIP.set(ip, Math.max(0, (connectionsPerIP.get(ip) || 1) - 1));
      await Analytics.endConversation(conversationId, 0);
    });

    ws.on('error', (err) => {
      logger.error({ err }, '[Gateway] WS Error');
      clearInterval(heartbeat);
      orchestrator.cleanup();
    });
  });

  logger.info(`[Gateway] WebSocket ready at /voice`);
}
