import { WebSocketServer } from "ws";
import { VoiceOrchestrator } from "../orchestrator/voiceOrchestrator.js";

export function setupVoiceGateway(server) {
  const wss = new WebSocketServer({ server, path: "/voice" });

  wss.on("connection", (ws) => {
    console.log("[Gateway] Client connected via WebSocket");

    const orchestrator = new VoiceOrchestrator(ws);
    // Send a welcome event to confirm connection
    ws.send(
      JSON.stringify({
        type: "CONNECTED",
        message: "WebSocket established. Backend ready.",
      }),
    );

    ws.on("message", (message, isBinary) => {
      // We expect binary PCM chunks.
      // If client sends JSON commands, we can process here.
      if (isBinary) {
        orchestrator.handleIncomingAudio(message);
      } else {
        try {
          const data = JSON.parse(message.toString());
          if (data.type === "PING") {
            // Optional latency check heartbeat
            ws.send(JSON.stringify({ type: "PONG", t: Date.now() }));
          }
        } catch (e) {
          console.log("[Gateway] Non-binary message parsing failed", e);
        }
      }
    });

    ws.on("close", () => {
      console.log("[Gateway] Client disconnected");
      orchestrator.cleanup();
    });

    ws.on("error", (err) => {
      console.error("[Gateway] WebSocket connection error:", err);
      orchestrator.cleanup();
    });
  });

  console.log(
    "[Gateway] WebSocket server initialized gracefully at route /voice",
  );
}
