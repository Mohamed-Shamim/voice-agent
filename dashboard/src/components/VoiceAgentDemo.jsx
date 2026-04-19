import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useContext,
} from "react";
import {
  Mic,
  MicOff,
  Bot,
  User,
  Wifi,
  WifiOff,
  AlertCircle,
  Loader2,
  Zap,
  Volume2,
  RotateCcw,
} from "lucide-react";
import AppContext from "../context/AppContext";
import { API_URL } from "../config";

// ─── Helpers ────────────────────────────────────────────────────────────────

function buildWsUrl(token) {
  const base = API_URL.replace(/^http/, "ws").replace(/^https/, "wss");
  return `${base}/voice?token=${token}`;
}

function getGradient(mood) {
  switch (mood) {
    case "happy":
      return "from-violet-500 via-purple-500 to-pink-500";
    case "thinking":
      return "from-blue-500 via-cyan-500 to-teal-500";
    case "error":
      return "from-red-500 via-orange-500 to-yellow-500";
    default:
      return "from-indigo-500 via-blue-500 to-cyan-500";
  }
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 mb-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
        <Bot className="w-4 h-4 text-white" />
      </div>
      <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl rounded-bl-sm px-4 py-3">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="block w-2 h-2 rounded-full bg-indigo-400"
              style={{
                animation: `typing-bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ChatBubble({ msg, isNew }) {
  const isUser = msg.role === "user";
  return (
    <div
      className={`flex items-end gap-2 mb-4 ${isUser ? "flex-row-reverse" : "flex-row"}`}
      style={{
        animation: isNew ? "bubble-in 0.3s cubic-bezier(0.34,1.56,0.64,1) both" : "none",
      }}
    >
      {/* Avatar */}
      <div
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-lg ${
          isUser
            ? "bg-gradient-to-br from-sky-500 to-blue-600 shadow-sky-500/30"
            : "bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/30"
        }`}
      >
        {isUser ? (
          <User className="w-4 h-4 text-white" />
        ) : (
          <Bot className="w-4 h-4 text-white" />
        )}
      </div>

      {/* Bubble */}
      <div
        className={`max-w-[70%] px-4 py-3 rounded-2xl text-sm leading-relaxed transition-all duration-200 ${
          isUser
            ? "bg-gradient-to-br from-indigo-600 to-blue-700 text-white rounded-br-sm shadow-lg shadow-indigo-500/25"
            : "bg-white/10 backdrop-blur-sm border border-white/15 text-gray-100 rounded-bl-sm"
        }`}
      >
        {msg.text || (
          <span className="text-gray-400 italic">
            {isUser ? "Listening…" : "Processing…"}
          </span>
        )}
      </div>
    </div>
  );
}

function PulsingOrb({ gradient, isActive, isListening }) {
  return (
    <div className="relative flex items-center justify-center">
      {/* Outer glow rings */}
      {isActive && (
        <>
          <div
            className={`absolute w-36 h-36 rounded-full bg-gradient-to-br ${gradient} opacity-10`}
            style={{ animation: "orb-ping 2s ease-out infinite" }}
          />
          <div
            className={`absolute w-28 h-28 rounded-full bg-gradient-to-br ${gradient} opacity-15`}
            style={{ animation: "orb-ping 2s ease-out 0.5s infinite" }}
          />
        </>
      )}
      {/* Orb */}
      <div
        className={`relative w-20 h-20 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center shadow-2xl transition-all duration-500 cursor-pointer select-none ${
          isActive ? "scale-110 shadow-indigo-500/50" : "scale-100 opacity-70"
        }`}
        style={isActive ? { animation: "orb-breathe 2s ease-in-out infinite" } : {}}
      >
        {isListening ? (
          <Volume2 className="w-8 h-8 text-white drop-shadow" />
        ) : (
          <Mic className="w-8 h-8 text-white drop-shadow" />
        )}

        {/* Live waveform bars */}
        {isListening && (
          <div className="absolute inset-0 flex items-center justify-center gap-0.5">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1 rounded-full bg-white/80"
                style={{
                  height: `${30 + Math.random() * 40}%`,
                  animation: `wave-bar 0.8s ease-in-out ${i * 0.12}s infinite alternate`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status, mood }) {
  const configs = {
    idle: {
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      label: "Connecting…",
      cls: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
    },
    connected: {
      icon: <Wifi className="w-3.5 h-3.5" />,
      label: "AI Ready",
      cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    },
    listening: {
      icon: <Mic className="w-3.5 h-3.5" />,
      label: "Listening…",
      cls: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    },
    thinking: {
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      label: "AI is thinking…",
      cls: "bg-violet-500/20 text-violet-300 border-violet-500/30",
    },
    speaking: {
      icon: <Volume2 className="w-3.5 h-3.5" />,
      label: "AI is speaking…",
      cls: "bg-purple-500/20 text-purple-300 border-purple-500/30",
    },
    error: {
      icon: <AlertCircle className="w-3.5 h-3.5" />,
      label: "Connection error",
      cls: "bg-red-500/20 text-red-300 border-red-500/30",
    },
    disconnected: {
      icon: <WifiOff className="w-3.5 h-3.5" />,
      label: "Disconnected",
      cls: "bg-gray-500/20 text-gray-400 border-gray-500/30",
    },
  };

  const cfg = configs[status] || configs.idle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${cfg.cls} transition-all duration-300`}
    >
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function VoiceAgentDemo() {
  const { apiKeys, loading } = useContext(AppContext);

  // Pick the first active key automatically
  const activeKey = apiKeys.find((k) => k.active) || apiKeys[0] || null;

  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("idle"); // idle|connected|listening|thinking|speaking|error|disconnected
  const [mood, setMood] = useState("default");
  const [errorMsg, setErrorMsg] = useState(null);
  const [sessionId] = useState(() => `session-${Date.now()}`);

  const wsRef = useRef(null);
  const chatEndRef = useRef(null);
  const reconnectTimer = useRef(null);
  const reconnectCount = useRef(0);
  const isMounted = useRef(true);

  // ── Auto-scroll ──────────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Connect / Disconnect ─────────────────────────────────────────────────
  const connect = useCallback(async () => {
    if (!activeKey) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setStatus("idle");
    setErrorMsg(null);

    try {
      // 1. Fetch short-lived JWT token
      const tokenRes = await fetch(`${API_URL}/api/widget/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: activeKey.key || activeKey.key_hash || activeKey.id,
          agentId: activeKey.agentId || "agent_915c7d7ebb73", // Fallback to provided demo agent
        }),
      });

      if (!tokenRes.ok) {
        throw new Error("Failed to authenticate API key.");
      }

      const { token } = await tokenRes.json();

      // 2. Connect with token
      const url = buildWsUrl(token);
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isMounted.current) return;
        reconnectCount.current = 0;
        setStatus("connected");
        setMood("default");
        console.log("[VoiceAgentDemo] WebSocket connected with token.");
      };

    ws.onmessage = (event) => {
      if (!isMounted.current) return;
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      handleServerEvent(data);
    };

    ws.onclose = (e) => {
      if (!isMounted.current) return;
      setStatus("disconnected");
      // Auto-reconnect up to 5 times
      if (reconnectCount.current < 5) {
        const delay = Math.min(1000 * 2 ** reconnectCount.current, 15000);
        reconnectCount.current++;
        reconnectTimer.current = setTimeout(connect, delay);
      }
    };

    ws.onerror = () => {
      if (!isMounted.current) return;
      setStatus("error");
      setErrorMsg("Could not reach the voice server. Is it running?");
      setMood("error");
    }
    } catch (err) {
      console.error("[VoiceAgentDemo] Connection failed:", err);
      setStatus("error");
      setErrorMsg(err.message);
    }
  }, [activeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-connect when key is available
  useEffect(() => {
    isMounted.current = true;
    if (activeKey) connect();
    return () => {
      isMounted.current = false;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [activeKey?.id]); // reconnect only if key changes

  // ── Event Handler ────────────────────────────────────────────────────────
  const handleServerEvent = useCallback((data) => {
    const { type } = data;

    switch (type) {
      case "call_start":
        setStatus("connected");
        setMood("default");
        break;

      case "call_end":
        setStatus("connected");
        setMood("default");
        break;

      case "user_transcript": {
        const text = data.text || "";
        const isFinal = data.is_final ?? true;
        setStatus(isFinal ? "thinking" : "listening");
        setMood("thinking");

        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "user") {
            return [
              ...prev.slice(0, -1),
              { ...last, text, isNew: false },
            ];
          }
          return [...prev, { id: Date.now(), role: "user", text, isNew: true }];
        });
        break;
      }

      case "assistant_response": {
        const text = data.text || "";
        setStatus("speaking");
        setMood("happy");
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant") {
            return [...prev.slice(0, -1), { ...last, text, isNew: false }];
          }
          return [
            ...prev,
            { id: Date.now(), role: "assistant", text, isNew: true },
          ];
        });
        break;
      }

      case "assistant_stream": {
        const token = data.token || "";
        setStatus("speaking");
        setMood("happy");
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant") {
            return [
              ...prev.slice(0, -1),
              { ...last, text: (last.text || "") + token, isNew: false },
            ];
          }
          return [
            ...prev,
            { id: Date.now(), role: "assistant", text: token, isNew: true },
          ];
        });
        break;
      }

      default:
        break;
    }
  }, []);

  // ── Restart session ──────────────────────────────────────────────────────
  const handleRestart = () => {
    setMessages([]);
    setStatus("idle");
    setMood("default");
    setErrorMsg(null);
    reconnectCount.current = 0;
    wsRef.current?.close();
    setTimeout(connect, 300);
  };

  // ── Render ───────────────────────────────────────────────────────────────
  const gradient = getGradient(mood);
  const isListening = status === "listening";
  const isThinking = status === "thinking";
  const isSpeaking = status === "speaking";
  const isActive = ["connected", "listening", "thinking", "speaking"].includes(status);
  const hasNoKey = !loading.keys && apiKeys.length === 0;

  return (
    <>
      {/* Keyframe animations */}
      <style>{`
        @keyframes orb-ping {
          0% { transform: scale(1); opacity: 0.2; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes orb-breathe {
          0%, 100% { transform: scale(1.1); }
          50% { transform: scale(1.18); }
        }
        @keyframes wave-bar {
          from { transform: scaleY(0.4); }
          to   { transform: scaleY(1); }
        }
        @keyframes typing-bounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50%       { transform: translateY(-5px); opacity: 1; }
        }
        @keyframes bubble-in {
          from { opacity: 0; transform: scale(0.85) translateY(8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes glow-pulse {
          0%, 100% { box-shadow: 0 0 20px rgba(99,102,241,0.3); }
          50%       { box-shadow: 0 0 40px rgba(99,102,241,0.6); }
        }
      `}</style>

      <div className="min-h-[80vh] flex flex-col lg:flex-row gap-6 p-6">

        {/* ── LEFT PANEL: Orb + Status ── */}
        <div className="lg:w-2/5 flex flex-col">
          <div
            className="relative flex-1 rounded-3xl overflow-hidden flex flex-col items-center justify-center gap-8 p-10 min-h-[420px]"
            style={{
              background:
                "linear-gradient(135deg, rgba(15,15,35,0.95), rgba(25,20,60,0.95))",
              backdropFilter: "blur(24px)",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 32px 64px rgba(0,0,0,0.4)",
              animation: isActive ? "glow-pulse 3s ease-in-out infinite" : "none",
            }}
          >
            {/* BG gradient blob */}
            <div
              className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-5 transition-all duration-1000`}
            />

            {/* Key name badge */}
            {activeKey && (
              <div className="absolute top-5 left-5 right-5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs text-white/50 font-mono bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
                  <Zap className="w-3 h-3 text-indigo-400" />
                  {activeKey.name}
                </span>
                <button
                  onClick={handleRestart}
                  title="Restart session"
                  className="p-1.5 rounded-full text-white/30 hover:text-white/70 hover:bg-white/10 transition-all duration-200"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* No-key fallback */}
            {hasNoKey ? (
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4">
                  <MicOff className="w-7 h-7 text-gray-500" />
                </div>
                <p className="text-gray-400 text-sm font-medium">No API key found</p>
                <p className="text-gray-600 text-xs mt-1">
                  Create an API key to enable the demo.
                </p>
              </div>
            ) : (
              <>
                {/* Pulsing Orb */}
                <PulsingOrb
                  gradient={gradient}
                  isActive={isActive}
                  isListening={isListening}
                />

                {/* Status */}
                <div className="flex flex-col items-center gap-3">
                  <StatusBadge status={status} />

                  {errorMsg && (
                    <p className="text-red-400/80 text-xs text-center max-w-[200px]">
                      {errorMsg}
                    </p>
                  )}

                  {status === "disconnected" && (
                    <button
                      onClick={handleRestart}
                      className="mt-2 px-4 py-2 text-xs font-semibold text-white rounded-xl bg-indigo-600/80 hover:bg-indigo-600 transition-all duration-200 active:scale-95"
                    >
                      Reconnect
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Bottom hint */}
            {isActive && (
              <p className="absolute bottom-5 text-white/25 text-xs">
                Speak naturally — AI is always ready
              </p>
            )}
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            {[
              { label: "Messages", val: messages.length },
              {
                label: "Status",
                val:
                  status === "connected"
                    ? "Ready"
                    : status.charAt(0).toUpperCase() + status.slice(1),
              },
              {
                label: "Latency",
                val: status === "idle" ? "—" : "< 1s",
              },
            ].map(({ label, val }) => (
              <div
                key={label}
                className="rounded-2xl text-center py-3 px-2"
                style={{
                  background: "rgba(15,15,35,0.7)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <p className="text-white font-bold text-base">{val}</p>
                <p className="text-white/30 text-xs mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── RIGHT PANEL: Chat ── */}
        <div className="lg:w-3/5 flex flex-col">
          <div
            className="flex-1 rounded-3xl flex flex-col overflow-hidden"
            style={{
              background:
                "linear-gradient(135deg, rgba(10,10,28,0.98), rgba(18,15,45,0.98))",
              border: "1px solid rgba(255,255,255,0.07)",
              boxShadow: "0 32px 64px rgba(0,0,0,0.3)",
              minHeight: "500px",
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-6 py-4"
              style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-500 ${
                    isActive
                      ? "bg-emerald-400 shadow-lg shadow-emerald-400/50"
                      : "bg-gray-600"
                  }`}
                  style={
                    isActive ? { animation: "orb-breathe 2s ease-in-out infinite" } : {}
                  }
                />
                <h2 className="text-sm font-semibold text-white/80">
                  Live Conversation
                </h2>
              </div>
              <span className="text-xs text-white/25 font-mono">{sessionId}</span>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-0 flex flex-col">
              {messages.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center text-center pb-12">
                  <div
                    className={`w-16 h-16 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center mb-4 opacity-60`}
                  >
                    <Mic className="w-7 h-7 text-white" />
                  </div>
                  <p className="text-white/30 text-sm font-medium">
                    {hasNoKey
                      ? "Create an API key to start"
                      : isActive
                        ? "Say something to start the conversation…"
                        : "Connecting to your AI agent…"}
                  </p>
                </div>
              )}

              {messages.map((msg, idx) => (
                <ChatBubble
                  key={msg.id || idx}
                  msg={msg}
                  isNew={msg.isNew}
                />
              ))}

              {isThinking && <TypingIndicator />}

              <div ref={chatEndRef} />
            </div>

            {/* Footer hint */}
            <div
              className="px-6 py-3 flex items-center justify-between"
              style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}
            >
              <span className="text-xs text-white/20">
                {isListening
                  ? "🔴 Recording your voice…"
                  : isSpeaking
                    ? "🟣 AI is responding…"
                    : isThinking
                      ? "🔵 Processing…"
                      : "⚪ Waiting for input"}
              </span>
              <span className="text-xs text-white/15">
                Powered by OpenAI GPT
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
