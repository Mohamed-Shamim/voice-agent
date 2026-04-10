import { WebSocketServer } from 'ws';
import { VoiceOrchestrator } from '../orchestrator/voiceOrchestrator.js';
import { PROVIDERS, DEFAULTS } from '../adapters/registry.js';
import { validateApiKey }     from '../api/keyManager.js';

/**
 * VoiceGateway — WebSocket transport layer.
 *
 * On connection:
 *  1. Extract ?api_key= from URL
 *  2. Validate against key store (skip if AUTH_DISABLED=true in .env)
 *  3. Reject with 4401 close code if invalid
 *  4. Create VoiceOrchestrator and begin session
 */
export function setupVoiceGateway(server) {
  const wss = new WebSocketServer({ server, path: '/voice' });

  const authEnabled = process.env.AUTH_DISABLED !== 'true';

  wss.on('connection', (ws, req) => {
    const clientId = `${req.socket.remoteAddress}:${req.socket.remotePort}`;
    const url      = new URL(req.url, 'ws://localhost');

    // ── API Key Auth ────────────────────────────────────────────────────────
    if (authEnabled) {
      const apiKey = url.searchParams.get('api_key') || '';
      const { valid, reason } = validateApiKey(apiKey);

      if (!valid) {
        console.warn(`[Gateway] ❌ Rejected ${clientId} — ${reason}`);
        ws.close(4401, reason || 'Unauthorized');
        return;
      }

      console.log(`[Gateway] ✅ Authenticated ${clientId}`);
    } else {
      console.log(`[Gateway] ⚠️  Auth disabled. Client connected: ${clientId}`);
    }

    // ── Provider config from URL params ─────────────────────────────────────
    const config = {
      stt: url.searchParams.get('stt') || DEFAULTS.stt,
      llm: url.searchParams.get('llm') || DEFAULTS.llm,
      tts: url.searchParams.get('tts') || DEFAULTS.tts,
      greeting: url.searchParams.get('greeting') || '',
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
