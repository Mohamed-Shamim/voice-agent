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
} from "./keyManager.js";

import {
  createAgent,
  listAgents,
  getAgent,
  deleteAgent,
  updateAgent,
} from "./agentManager.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function json(res, statusCode, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, x-admin-secret",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve) => {
    if (
      req.method === "GET" ||
      req.method === "DELETE" ||
      req.method === "OPTIONS"
    ) {
      resolve("");
      return;
    }
    let data = "";
    req.on("data", (chunk) => {
      data += chunk.toString();
    });
    req.on("end", () => resolve(data));
    req.on("error", () => resolve(""));
  });
}

function isAuthorized(req) {
  // Check if authenticated via Neon Auth (JWT)
  if (req.user) return true;

  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    const ip = req.socket?.remoteAddress || "";
    return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
  }
  return req.headers["x-admin-secret"] === secret;
}

/**
 * Handle /api/* routes.
 */
export async function handleAdminRoutes(req, res) {
  const rawPath = (req.url || "/").split("?")[0];
  const segments = rawPath.replace(/^\//, "").split("/");

  if (segments[0] !== "api") return false;

  try {
    if (req.method === "OPTIONS") {
      json(res, 204, {});
      return true;
    }

    if (!isAuthorized(req)) {
      json(res, 401, { error: "Unauthorized. Pass x-admin-secret header." });
      return true;
    }

    // ── API Keys ─────────────────────────────────────────────────────────────

    // POST /api/keys
    if (req.method === "POST" && segments[1] === "keys" && !segments[2]) {
      const raw = await readBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const record = await createApiKey(body);

      json(res, 201, {
        success: true,
        message: "✅ API key created.",
        ...record
      });
      return true;
    }

    // GET /api/keys/count
    if (req.method === "GET" && segments[1] === "keys" && segments[2] === "count") {
      json(res, 200, { activeKeys: await getKeyCount() });
      return true;
    }

    // GET /api/keys
    if (req.method === "GET" && segments[1] === "keys" && !segments[2]) {
      json(res, 200, { keys: await listApiKeys() });
      return true;
    }

    // DELETE /api/keys/:id
    if (req.method === "DELETE" && segments[1] === "keys" && segments[2]) {
      const ok = await revokeApiKey(segments[2]);
      if (ok) {
        json(res, 200, { success: true, message: `Key ${segments[2]} revoked.` });
      } else {
        json(res, 404, { error: `Key ID "${segments[2]}" not found.` });
      }
      return true;
    }

    // ── Agents ───────────────────────────────────────────────────────────────

    // GET /api/agents
    if (req.method === "GET" && segments[1] === "agents" && !segments[2]) {
      const agents = await listAgents();
      json(res, 200, { agents });
      return true;
    }

    // GET /api/agents/:id
    if (req.method === "GET" && segments[1] === "agents" && segments[2]) {
      const agent = await getAgent(segments[2]);
      if (agent) {
        json(res, 200, { agent });
      } else {
        json(res, 404, { error: "Agent not found" });
      }
      return true;
    }

    // POST /api/agents
    if (req.method === "POST" && segments[1] === "agents") {
      const raw = await readBody(req);
      const body = JSON.parse(raw);
      const agent = await createAgent(body);
      json(res, 201, { success: true, agent });
      return true;
    }

    // PUT /api/agents/:id
    if (req.method === "PUT" && segments[1] === "agents" && segments[2]) {
      const raw = await readBody(req);
      const body = JSON.parse(raw);
      const updated = await updateAgent(segments[2], body);
      if (updated) {
        json(res, 200, { success: true, agent: updated });
      } else {
        json(res, 404, { error: "Agent not found" });
      }
      return true;
    }

    // DELETE /api/agents/:id
    if (req.method === "DELETE" && segments[1] === "agents" && segments[2]) {
      const ok = await deleteAgent(segments[2]);
      if (ok) {
        json(res, 200, { success: true, message: "Agent deleted" });
      } else {
        json(res, 404, { error: "Agent not found" });
      }
      return true;
    }

    // Unknown /api/* route
    json(res, 404, { error: `Unknown API route: ${req.method} ${rawPath}` });
    return true;
  } catch (err) {
    console.error("[AdminRoutes] Unhandled error:", err);
    json(res, 500, { error: "Internal server error", detail: err.message });
    return true;
  }
}

