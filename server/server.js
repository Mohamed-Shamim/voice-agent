import "dotenv/config";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { setupVoiceGateway } from "./gateway/voiceGateway.js";
import { handleAdminRoutes } from "./api/adminRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  // ── 0. Global CORS Handlers ───────────────────────────────────────────────
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS",
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, x-admin-secret, x-api-key",
  );

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  // ── 1. Admin API routes (/api/*) ──────────────────────────────────────────
  const handled = await handleAdminRoutes(req, res);
  if (handled) return;

  // ── 2. Static file server (client/) ──────────────────────────────────────
  const safeUrl = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const filePath = path.join(__dirname, "../client", safeUrl);

  const extname = path.extname(filePath);
  const contentTypes = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".html": "text/html",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".svg": "image/svg+xml",
  };
  const contentType = contentTypes[extname] || "text/html";

  fs.readFile(filePath, (err, content) => {
    if (err) {
      const code = err.code === "ENOENT" ? 404 : 500;
      res.writeHead(code, { "Content-Type": "text/plain" });
      res.end(code === 404 ? "Not Found" : `Server Error: ${err.code}`);
    } else {
      res.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      });
      res.end(content);
    }
  });
});

// ── WebSocket Voice Gateway ────────────────────────────────────────────────
setupVoiceGateway(server);

server.listen(PORT, () => {
  console.log(`\n[Server] ──────────────────────────────────────────────`);
  console.log(`[Server] 🚀  http://localhost:${PORT}`);
  console.log(`[Server] 🎙  ws://localhost:${PORT}/voice`);
  console.log(
    `[Server] 🔑  POST http://localhost:${PORT}/api/keys  (create key)`,
  );
  console.log(
    `[Server] 🔑  GET  http://localhost:${PORT}/api/keys  (list keys)`,
  );
  console.log(
    `[Server] Auth:   ${process.env.AUTH_DISABLED === "true" ? "⚠️  DISABLED" : "✅ ENABLED"}`,
  );
  console.log(`[Server] ──────────────────────────────────────────────\n`);
});
