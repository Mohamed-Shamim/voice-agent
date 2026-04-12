import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { VoiceOrchestrator } from '../orchestrator/voiceOrchestrator.js';
import { PROVIDERS, DEFAULTS } from '../adapters/registry.js';

export function setupVoiceGateway(server) {
  const wss = new WebSocketServer({ server, path: '/voice' });

  const authEnabled = process.env.AUTH_DISABLED !== 'true';

  wss.on('connection', (ws, req) => {
    const clientId = `${req.socket.remoteAddress}:${req.socket.remotePort}`;
    const url      = new URL(req.url, 'ws://localhost');

    // ── JWT / Token Auth ───────────────────────────────────────────────────
    if (authEnabled) {
      const token = url.searchParams.get('token') || '';
      
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = decoded.userId;
        console.log(`[Gateway] ✅ Authenticated ${clientId} (User: ${req.userId})`);
      } catch (err) {
        console.warn(`[Gateway] ❌ Auth failed for ${clientId}: ${err.message}`);
        ws.close(4401, 'Unauthorized');
        return;
      }
    } else {
      console.log(`[Gateway] ⚠️  Auth disabled. Client connected: ${clientId}`);
    }

    // ── Provider config from URL params ─────────────────────────────────────
    const config = {
      stt: url.searchParams.get('stt') || DEFAULTS.stt,
      llm: url.searchParams.get('llm') || DEFAULTS.llm,
      tts: url.searchParams.get('tts') || DEFAULTS.tts,
      greeting: url.searchParams.get('greeting') || '',
      siteId: url.searchParams.get('siteId') || null,
    };

    const orchestrator = new VoiceOrchestrator(ws, config);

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

    // ── Incoming messages ───────────────────────────────────────────────────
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
            console.log('[Gateway] SET_PROVIDER:', data.providers);
            orchestrator.setProviders(data.providers || {});
            break;
          case 'CONTEXT_TRIGGER':
            console.log(`[Gateway] CONTEXT_TRIGGER: ${data.trigger}`);
            if (data.trigger) {
              orchestrator.handleTrigger(data.trigger);
            }
            break;
          default:
            console.log('[Gateway] Unknown command:', data.type);
        }
      } catch (err) {
        console.warn('[Gateway] Message parse error:', err.message);
      }
    });

    ws.on('close', (code) => {
      console.log(`[Gateway] Disconnected: ${clientId} (code ${code})`);
      orchestrator.cleanup();
    });

    ws.on('error', (err) => {
      console.error(`[Gateway] WS error for ${clientId}:`, err.message);
      orchestrator.cleanup();
    });
  });

  console.log(`[Gateway] WebSocket ready at /voice (auth: ${authEnabled ? 'ON' : 'OFF'})`);
}
