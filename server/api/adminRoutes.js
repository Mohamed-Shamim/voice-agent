/**
 * Admin REST API routes for API key management.
 *
 * All routes require a master ADMIN_SECRET header (set in .env) so
 * only the developer can manage keys — not end users.
 *
 * Routes:
 *   POST   /api/keys          → create a new key
 *   GET    /api/keys          → list all keys (masked)
 *   DELETE /api/keys/:id      → revoke a key
 *   GET    /api/keys/count    → count active keys
 */

import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  getKeyCount,
} from './keyManager.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

function json(res, statusCode, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-secret',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve) => {
    // Only read body for methods that can have one
    if (req.method === 'GET' || req.method === 'DELETE' || req.method === 'OPTIONS') {
      resolve('');
      return;
    }
    let data = '';
    req.on('data', (chunk) => { data += chunk.toString(); });
    req.on('end',  () => resolve(data));
    req.on('error', () => resolve(''));
  });
}

function isAuthorized(req) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    // No secret configured → only allow loopback
    const ip = req.socket?.remoteAddress || '';
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  }
  return req.headers['x-admin-secret'] === secret;
}

/**
 * Handle /api/* routes.  Returns true if the request was matched and responded to.
 * Returns false if the URL is not under /api/ so the caller can fall-through.
 */
export async function handleAdminRoutes(req, res) {
  // Only intercept /api/... paths
  const rawPath  = (req.url || '/').split('?')[0];
  const segments = rawPath.replace(/^\//, '').split('/');

  if (segments[0] !== 'api') return false;

  try {
    // ── CORS pre-flight ─────────────────────────────────────────────────────
    if (req.method === 'OPTIONS') {
      json(res, 204, {});
      return true;
    }

    // ── Auth gate ───────────────────────────────────────────────────────────
    if (!isAuthorized(req)) {
      json(res, 401, { error: 'Unauthorized. Pass x-admin-secret header.' });
      return true;
    }

    // ── Routes ─────────────────────────────────────────────────────────────

    // POST /api/keys
    if (req.method === 'POST' && segments[1] === 'keys' && !segments[2]) {
      const raw  = await readBody(req);
      let body   = {};
      try { if (raw) body = JSON.parse(raw); } catch (_) {}

      const record = createApiKey({
        name:  body.name  || 'Unnamed',
        owner: body.owner || '',
        note:  body.note  || '',
      });

      json(res, 201, {
        success:   true,
        message:   '✅ API key created. Save it now — the full key is only shown once.',
        key:       record.key,
        id:        record.id,
        name:      record.name,
        createdAt: record.createdAt,
      });
      return true;
    }

    // GET /api/keys/count
    if (req.method === 'GET' && segments[1] === 'keys' && segments[2] === 'count') {
      json(res, 200, { activeKeys: getKeyCount() });
      return true;
    }

    // GET /api/keys
    if (req.method === 'GET' && segments[1] === 'keys' && !segments[2]) {
      json(res, 200, { keys: listApiKeys() });
      return true;
    }

    // DELETE /api/keys/:id
    if (req.method === 'DELETE' && segments[1] === 'keys' && segments[2]) {
      const ok = revokeApiKey(segments[2]);
      if (ok) {
        json(res, 200, { success: true, message: `Key ${segments[2]} revoked.` });
      } else {
        json(res, 404, { error: `Key ID "${segments[2]}" not found.` });
      }
      return true;
    }

    // Unknown /api/* route
    json(res, 404, { error: `Unknown API route: ${req.method} ${rawPath}` });
    return true;

  } catch (err) {
    console.error('[AdminRoutes] Unhandled error:', err);
    json(res, 500, { error: 'Internal server error', detail: err.message });
    return true;
  }
}
