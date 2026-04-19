import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";
import rateLimit from "express-rate-limit";

import { setupVoiceGateway } from "./gateway/voiceGateway.js";
import authRoutes from "./routes/auth.route.js";
import { authjsHandler } from "./routes/authjs.route.js";
import adminRoutes from "./routes/admin.route.js";
import brainRoutes from "./routes/brain.route.js";
import voicesRouter from "./routes/voices.route.js";
import widgetRouter from "./routes/widget.route.js";
import productsRouter from "./routes/products.route.js";
import { logger } from "./utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);

// ── 1. Rate Limiters ────────────────────────────────────────────────────────
// Public endpoints (voice preview, widget token) — strict: 10 req/min
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});

// Crawl brain — expensive: 5 req/min
const brainLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many crawl requests. Please wait a moment." },
});

// Product search — cheap query: 20 req/min
const productsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many search requests." },
});

// Auth endpoints — very strict: 10 per 15 min
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
});

// ── 2. Global Middleware ────────────────────────────────────────────────────
// Trusted origins for the dashboard / dev tools
const TRUSTED_ORIGINS = new Set(
  [
    process.env.CLIENT_URL || "http://localhost:5173",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5501",
    "http://127.0.0.1:5501",
    // Add any additional dashboard / staging origins here
  ].filter(Boolean),
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (no origin header) and trusted origins
      if (!origin || TRUSTED_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      // Public widget token endpoint — allow ANY origin so the widget
      // can be embedded on third-party sites
      callback(null, true);
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

// Serve widget.js and any other static files from server/public/
app.use(express.static(path.join(__dirname, "public")));

// Serve test-store for demo/testing
app.use("/test-store", express.static("test-store"));

// ── 3. Apply Rate Limiters BEFORE routes ───────────────────────────────────
app.use("/api/voice/preview", publicLimiter);
app.use("/api/widget/token", publicLimiter);
app.use("/api/brain", brainLimiter);
app.use("/api/products", productsLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

// ── 4. API Routes ──────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/auth", authjsHandler); // Auth.js OAuth handler
app.use("/api/brain", brainRoutes);
app.use("/api", voicesRouter);
app.use("/api", widgetRouter);
app.use("/api", productsRouter);
app.use("/api", adminRoutes); // auth-protected admin routes last

// ── 5. WebSocket Voice Gateway ─────────────────────────────────────────────
setupVoiceGateway(server);

// ── 6. Start ───────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  logger.info(`[Server] 🚀 vami Platform ready at http://localhost:${PORT}`);
  logger.info(`[Server] 🎙  Voice Gateway at ws://localhost:${PORT}/voice`);
  logger.info(
    `[Server] 🧩 SDK Script: http://localhost:${PORT}/vami.js`,
  );
});
