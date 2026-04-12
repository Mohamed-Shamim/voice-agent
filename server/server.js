import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import cookieParser from "cookie-parser";
import { setupVoiceGateway } from "./gateway/voiceGateway.js";
import authRoutes from "./routes/auth.route.js";
import adminRoutes from "./routes/admin.route.js";
import brainRoutes from "./routes/brain.route.js";

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);

// ── 1. Global Middleware ────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// ── 2. API Routes ──────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/brain", brainRoutes);
app.use("/api", adminRoutes);

// ── 4. WebSocket Voice Gateway ─────────────────────────────────────────────
setupVoiceGateway(server);

server.listen(PORT, () => {
  console.log(`\n[Server] 🚀 Express ready at http://localhost:${PORT}`);
  console.log(`[Server] 🎙  WebSocket at ws://localhost:${PORT}/voice\n`);
});
