import React, { useState, useContext, useEffect, useRef } from "react";
import AppContext from "../context/AppContext";
import {
  Mic, Bell, ChevronRight, Play, Volume2, User, Link2,
  CheckCircle2, XCircle, Loader2, RefreshCw, Copy, Check,
} from "lucide-react";
import { BackgroundWaves } from "../components/BackgroundWaves";
import { adminApi } from "../api/adminApi";

// ─── Constants ───────────────────────────────────────────────────────────────
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
const WS_BASE_URL  = API_BASE_URL.replace(/^http/, "ws");

const GLASS_PANEL =
  "bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] relative overflow-hidden";
const TEXT_MUTED = "text-purple-100/60";

// Fallback voices if API is unreachable
const FALLBACK_VOICES = [
  { id: "aura-2-thalia-en",      name: "Thalia",    gender: "female", provider: "deepgram"   },
  { id: "aura-2-orion-en",       name: "Orion",     gender: "male",   provider: "deepgram"   },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah",     gender: "female", provider: "elevenlabs" },
  { id: "TX3LPaxmHKxFdv7VOQHJ", name: "Liam",      gender: "male",   provider: "elevenlabs" },
];

// ─── Sub-components ──────────────────────────────────────────────────────────

const Stepper = ({ currentStep }) => {
  const steps = [
    { num: 1, label: "Create Agent"   },
    { num: 2, label: "Connect Website" },
    { num: 3, label: "Install Script"  },
    { num: 4, label: "Talk To AI"      },
  ];
  return (
    <div className="flex items-center justify-center max-w-3xl mx-auto mb-12 relative z-10">
      {steps.map((step, idx) => (
        <React.Fragment key={step.num}>
          <div className="flex flex-col items-center relative group">
            <div className={`flex items-center gap-2.5 px-2 py-1 transition-all duration-500 ${currentStep >= step.num ? "opacity-100" : "opacity-50"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-500
                ${currentStep >= step.num
                  ? "bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.6)]"
                  : "bg-white/5 border border-white/20 text-white"}`}>
                {step.num}
              </div>
              <span className={`text-sm tracking-wide ${currentStep >= step.num ? "text-white font-medium" : "text-white"}`}>
                {step.label}
              </span>
            </div>
            {currentStep >= step.num && (
              <div className="absolute -bottom-3 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-purple-400 to-transparent" />
            )}
          </div>
          {idx < steps.length - 1 && (
            <div className="w-16 h-[1.5px] mx-2 relative overflow-hidden bg-white/10 rounded-full">
              <div className={`absolute left-0 top-0 bottom-0 bg-purple-500 transition-all duration-700 ${currentStep > step.num ? "w-full" : "w-0"}`} />
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

const Label = ({ children }) => (
  <label className="block text-purple-100/70 text-sm mb-3 font-medium">{children}</label>
);

const SelectButton = ({ active, children, onClick, icon: Icon }) => (
  <button
    id={`select-btn-${String(children).toLowerCase().replace(/\s+/g, '-')}`}
    onClick={onClick}
    className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm transition-all duration-300
      ${active
        ? "bg-gradient-to-r from-purple-600/90 to-purple-800/90 border border-purple-500/50 text-white shadow-[0_0_15px_rgba(147,51,234,0.3)]"
        : "bg-white/[0.03] border border-white/10 text-white/70 hover:bg-white/10"}`}
  >
    {Icon && <Icon className="w-4 h-4" />}
    {children}
  </button>
);

// ─── Main Component ───────────────────────────────────────────────────────────

export default function SetupWizard() {
  const { addAgent, setCurrentPage, notify } = useContext(AppContext);

  const [currentStep,   setCurrentStep]   = useState(1);
  const [createdAgent,  setCreatedAgent]   = useState(null);

  // Step 1 state
  const [name,         setName]         = useState("My Sales Assistant");
  const [activeUseCase,setActiveUseCase] = useState("Sales");
  const [instructions, setInstructions] = useState("You are a helpful sales assistant...");
  const [activeTone,   setActiveTone]   = useState("Professional");

  // Voice state (loaded from API)
  const [voices,        setVoices]        = useState(FALLBACK_VOICES);
  const [selectedVoice, setSelectedVoice] = useState(FALLBACK_VOICES[0]);
  const [previewingId,  setPreviewingId]  = useState(null);
  const audioRef = useRef(null);

  // Step 2 state
  const [websiteUrl,  setWebsiteUrl]  = useState("");
  const [isScanning,  setIsScanning]  = useState(false);
  const [scanStatus,  setScanStatus]  = useState(null); // null | 'pending' | 'crawling' | 'ready' | 'failed'
  const [pagesFound,  setPagesFound]  = useState(0);
  const [siteId,      setSiteId]      = useState(null);
  const pollRef = useRef(null);

  // Step 3 state
  const [copied, setCopied] = useState(false);

  // ── Load voice catalog on mount ──────────────────────────────────────────
  useEffect(() => {
    adminApi.voices.list()
      .then(({ voices: v }) => {
        setVoices(v);
        setSelectedVoice(v[0]);
      })
      .catch(() => {
        // silently fall back to static list
      });
  }, []);

  // Stop polling on unmount
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  // ── Step 1 handlers ──────────────────────────────────────────────────────

  const handlePreviewVoice = async (voice) => {
    if (previewingId === voice.id) return;
    setPreviewingId(voice.id);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    try {
      const blob = await adminApi.voices.preview(
        "Hello! I'm your AI sales assistant. How can I help you today?",
        voice.id,
        voice.provider
      );
      const url  = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended   = () => setPreviewingId(null);
      audio.onerror   = () => setPreviewingId(null);
      audio.play();
    } catch {
      notify("Voice preview unavailable", "error");
      setPreviewingId(null);
    }
  };

  const handleCreate = async () => {
    if (!name.trim()) { notify("Please enter an agent name", "error"); return; }
    const agentData = {
      name,
      role:          activeUseCase,
      useCase:       activeUseCase,
      voice:         selectedVoice.name,
      voiceId:       selectedVoice.id,
      voiceProvider: selectedVoice.provider,
      tone:          activeTone,
      instructions,
    };
    const agent = await addAgent(agentData);
    if (agent) {
      setCreatedAgent(agent);
      setCurrentStep(2);
    }
  };

  // ── Step 2 handlers ──────────────────────────────────────────────────────

  const startPolling = (id) => {
    pollRef.current = setInterval(async () => {
      try {
        const { status, pages_crawled } = await adminApi.brain.status(id);
        setScanStatus(status);
        setPagesFound(pages_crawled || 0);

        if (status === "ready") {
          clearInterval(pollRef.current);
          setIsScanning(false);
          notify("Website brain loaded! ✅", "success");
          setTimeout(() => setCurrentStep(3), 1200);
        }
        if (status === "failed") {
          clearInterval(pollRef.current);
          setIsScanning(false);
        }
      } catch { /* ignore poll errors */ }
    }, 2000);
  };

  const handleScanWebsite = async () => {
    if (!websiteUrl) { notify("Please enter a website URL", "error"); return; }
    setIsScanning(true);
    setScanStatus("pending");
    setPagesFound(0);
    if (pollRef.current) clearInterval(pollRef.current);

    try {
      const { siteId: id } = await adminApi.brain.register(websiteUrl, createdAgent?.id);
      setSiteId(id);
      startPolling(id);
    } catch (err) {
      setScanStatus("failed");
      setIsScanning(false);
      notify(err.message || "Failed to start crawl", "error");
    }
  };

  const handleRetry = () => {
    setScanStatus(null);
    setWebsiteUrl("");
  };

  // ── Step 3 handlers ──────────────────────────────────────────────────────

  const generateSnippet = () => `<script>
window.AntiGravityConfig = {
  agentId:        "${createdAgent?.id || "demo-agent-123"}",
  role:           "${createdAgent?.role || "Sales"}",
  tone:           "${createdAgent?.tone || "Professional"}",
  voiceId:        "${selectedVoice?.id || "aura-2-thalia-en"}",
  provider:       "${selectedVoice?.provider || "deepgram"}",
  siteId:         "${siteId || ""}",
  wsUrl:          "${WS_BASE_URL}",
  autoGreeting:   true,
  autoSearch:     true,
  position:       "bottom-right",
  theme:          "dark",
  websiteContext: ${!!siteId}
};
</script>
<script src="${API_BASE_URL}/widget.js" async></script>`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(generateSnippet());
    setCopied(true);
    notify("Copied to clipboard!", "success");
    setTimeout(() => setCopied(false), 3000);
  };

  // ── Scan status display ──────────────────────────────────────────────────
  const ScanStatusDisplay = () => {
    if (!scanStatus) return null;
    const states = {
      pending:  { icon: <Loader2 className="w-5 h-5 animate-spin text-purple-300" />,    text: "Registering site...",               color: "text-purple-200" },
      crawling: { icon: <Loader2 className="w-5 h-5 animate-spin text-blue-300" />,      text: `Crawling pages... (${pagesFound} found)`, color: "text-blue-200" },
      ready:    { icon: <CheckCircle2 className="w-5 h-5 text-green-400" />,              text: `✅ Brain loaded! (${pagesFound} pages)`,  color: "text-green-300" },
      failed:   { icon: <XCircle className="w-5 h-5 text-red-400" />,                    text: "❌ Crawl failed.",                    color: "text-red-300"   },
    };
    const s = states[scanStatus];
    return (
      <div className="mt-6">
        <div className={`flex items-center justify-center gap-3 text-sm font-medium ${s.color}`}>
          {s.icon}
          <span>{s.text}</span>
        </div>
        {scanStatus === "failed" && (
          <div className="flex flex-col items-center mt-4 gap-3">
            <p className="text-red-400/80 text-xs">Check that the URL is correct and publicly accessible.</p>
            <button
              id="retry-scan-btn"
              onClick={handleRetry}
              className="flex items-center gap-2 text-sm bg-white/10 hover:bg-white/20 border border-white/20 text-white px-5 py-2 rounded-lg transition-all"
            >
              <RefreshCw className="w-4 h-4" /> Retry Scan
            </button>
          </div>
        )}
      </div>
    );
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen font-sans overflow-x-hidden selection:bg-purple-500/30 text-white">
      <BackgroundWaves />

      <main className="max-w-6xl mx-auto px-6 py-10 relative z-10">
        <Stepper currentStep={currentStep} />

        {/* Title */}
        <div className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-semibold mb-3 tracking-wide text-white drop-shadow-md">
            Setup Your AI Voice Agent
          </h1>
          <p className="text-purple-200/70 text-sm md:text-base max-w-2xl mx-auto">
            Get up and running in four steps. Your AI will talk to your website visitors like magic!
          </p>
        </div>

        {/* Card */}
        <div className="max-w-5xl mx-auto relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-[2rem] blur-xl opacity-50 -z-10" />
          <div className={`${GLASS_PANEL} p-8 md:p-10 shadow-[0_0_50px_-12px_rgba(147,51,234,0.25)]`}>

            {/* ── STEP 1: CREATE AGENT ─── */}
            {currentStep === 1 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="mb-8 border-b border-white/5 pb-6">
                  <h2 className="text-2xl font-medium mb-2 text-white">Step 1: Create Your Voice Agent</h2>
                  <p className={`text-sm ${TEXT_MUTED}`}>Personalize your AI to match your business needs and brand.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-12">
                  <div className="space-y-7">
                    {/* Name */}
                    <div>
                      <Label>Agent Name:</Label>
                      <input
                        id="agent-name-input"
                        type="text"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="w-full bg-[#0B0A1F]/60 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-purple-500/70 transition-all"
                      />
                    </div>

                    {/* Use Case */}
                    <div>
                      <Label>Use Case:</Label>
                      <div className="flex flex-wrap gap-3">
                        {["Sales", "Customer Support", "Website Greeter", "Custom"].map(uc => (
                          <SelectButton
                            key={uc}
                            active={activeUseCase === uc}
                            onClick={() => setActiveUseCase(uc)}
                          >{uc}</SelectButton>
                        ))}
                      </div>
                    </div>

                    {/* Tone */}
                    <div>
                      <Label>Tone:</Label>
                      <div className="flex flex-wrap gap-3">
                        {["Friendly", "Professional", "Persuasive", "Funny"].map(t => (
                          <SelectButton
                            key={t}
                            active={activeTone === t}
                            onClick={() => setActiveTone(t)}
                          >{t}</SelectButton>
                        ))}
                      </div>
                    </div>

                    {/* Instructions */}
                    <div>
                      <Label>Instructions:</Label>
                      <textarea
                        id="agent-instructions-input"
                        value={instructions}
                        onChange={e => setInstructions(e.target.value)}
                        rows={3}
                        className="w-full bg-[#0B0A1F]/60 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-purple-500/70 transition-all resize-none"
                      />
                    </div>
                  </div>

                  {/* Voice picker */}
                  <div className="flex flex-col gap-4 pt-2 border-t lg:border-t-0 lg:border-l border-white/5 lg:pl-8">
                    <Label>Select Voice:</Label>
                    <div className="flex flex-col gap-3 max-h-72 overflow-y-auto pr-1">
                      {voices.map(v => (
                        <div
                          key={v.id}
                          onClick={() => setSelectedVoice(v)}
                          className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-200
                            ${selectedVoice?.id === v.id
                              ? "bg-purple-600/20 border-purple-500/50"
                              : "bg-white/[0.02] border-white/10 hover:bg-white/[0.06]"}`}
                        >
                          {/* Avatar */}
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0
                            ${v.gender === "female" ? "bg-pink-500/20" : "bg-blue-500/20"}`}>
                            {v.gender === "female"
                              ? <User className="w-5 h-5 text-pink-300" />
                              : <Mic  className="w-5 h-5 text-blue-300" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-white">{v.name}</div>
                            <div className="text-xs text-white/40 capitalize">{v.provider}</div>
                          </div>
                          {/* Preview button */}
                          <button
                            id={`preview-voice-${v.id}`}
                            onClick={e => { e.stopPropagation(); handlePreviewVoice(v); }}
                            className={`p-1.5 rounded-lg border text-xs transition-all
                              ${previewingId === v.id
                                ? "bg-purple-500/30 border-purple-400/50 text-purple-200"
                                : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10"}`}
                          >
                            {previewingId === v.id
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <Volume2 className="w-3.5 h-3.5" />}
                          </button>
                          {/* Selected indicator */}
                          {selectedVoice?.id === v.id && (
                            <CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-12 pt-6 flex items-center justify-between border-t border-white/5">
                  <button
                    id="cancel-setup-btn"
                    onClick={() => setCurrentPage("dashboard")}
                    className="bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/10 px-8 py-3 rounded-xl text-sm font-medium transition-all"
                  >Cancel</button>
                  <button
                    id="create-agent-btn"
                    onClick={handleCreate}
                    className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  >
                    Continue <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ── STEP 2: CONNECT WEBSITE ─── */}
            {currentStep === 2 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl mx-auto text-center py-8">
                <div className="w-16 h-16 rounded-full bg-purple-500/20 flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(168,85,247,0.3)] border border-purple-500/30">
                  <Link2 className="w-8 h-8 text-purple-300" />
                </div>
                <h2 className="text-3xl font-medium mb-4 text-white">Connect Your Website</h2>
                <p className={`text-base mb-10 max-w-lg mx-auto ${TEXT_MUTED}`}>
                  We'll automatically scan your site to learn about your products and business — your AI is instantly trained.
                </p>

                {!isScanning && !["ready", "failed"].includes(scanStatus) && (
                  <div className="relative max-w-md mx-auto">
                    <input
                      id="website-url-input"
                      type="url"
                      placeholder="https://yourwebsite.com"
                      value={websiteUrl}
                      onChange={e => setWebsiteUrl(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleScanWebsite()}
                      className="w-full bg-[#0B0A1F]/60 border border-purple-500/30 rounded-xl pl-4 pr-32 py-4 text-white text-md outline-none focus:border-purple-400 transition-all"
                    />
                    <button
                      id="scan-website-btn"
                      onClick={handleScanWebsite}
                      disabled={!websiteUrl}
                      className="absolute right-2 top-2 bottom-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white px-6 rounded-lg text-sm font-medium transition-all"
                    >
                      Scan Website
                    </button>
                  </div>
                )}

                {isScanning && (
                  <div className="relative max-w-md mx-auto">
                    <input
                      type="url"
                      value={websiteUrl}
                      disabled
                      className="w-full bg-[#0B0A1F]/40 border border-purple-500/20 rounded-xl pl-4 pr-32 py-4 text-white/50 text-md outline-none"
                    />
                    <div className="absolute right-2 top-2 bottom-2 bg-purple-600/50 text-white px-6 rounded-lg text-sm font-medium flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Scanning
                    </div>
                  </div>
                )}

                <ScanStatusDisplay />

                {!scanStatus && (
                  <div className="mt-16 flex justify-center">
                    <button
                      id="skip-website-btn"
                      onClick={() => setCurrentStep(3)}
                      className={`text-sm transition-colors decoration-white/30 hover:underline underline-offset-4 ${TEXT_MUTED} hover:text-white`}
                    >
                      Skip this step
                    </button>
                  </div>
                )}

                {scanStatus === "ready" && (
                  <div className="mt-8 flex justify-center">
                    <button
                      id="next-to-snippet-btn"
                      onClick={() => setCurrentStep(3)}
                      className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white px-8 py-3 rounded-xl text-sm font-medium transition-all"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── STEP 3: INSTALL SCRIPT ─── */}
            {currentStep === 3 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-3xl mx-auto py-4">
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-medium mb-4 text-white">Install The Script</h2>
                  <p className={`text-base max-w-lg mx-auto ${TEXT_MUTED}`}>
                    Copy and paste this snippet right before the closing <code>&lt;/body&gt;</code> tag of your website.
                  </p>
                </div>

                <div className="relative group/code">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-500/30 to-indigo-500/30 rounded-xl blur opacity-70 group-hover/code:opacity-100 transition duration-500" />
                  <div className="relative bg-[#0B0A1F] border border-purple-500/20 rounded-xl p-6 shadow-2xl overflow-hidden">
                    <pre className="text-purple-200/80 text-xs font-mono overflow-x-auto whitespace-pre leading-relaxed">
{generateSnippet()}
                    </pre>
                    <button
                      id="copy-snippet-btn"
                      onClick={handleCopyCode}
                      className="absolute top-4 right-4 flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-all"
                    >
                      {copied ? <><Check className="w-3.5 h-3.5 text-green-400" /> Copied!</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
                    </button>
                  </div>
                </div>

                {/* Info badges */}
                <div className="mt-6 flex flex-wrap gap-3 justify-center">
                  {siteId && (
                    <span className="text-xs bg-green-500/10 border border-green-500/20 text-green-300 px-3 py-1.5 rounded-full">
                      ✅ Website brain connected
                    </span>
                  )}
                  <span className="text-xs bg-purple-500/10 border border-purple-500/20 text-purple-300 px-3 py-1.5 rounded-full">
                    🎤 Voice: {selectedVoice?.name} ({selectedVoice?.provider})
                  </span>
                  <span className="text-xs bg-blue-500/10 border border-blue-500/20 text-blue-300 px-3 py-1.5 rounded-full">
                    🤖 Agent: {createdAgent?.name}
                  </span>
                </div>

                <div className="mt-12 flex items-center justify-between border-t border-white/5 pt-8">
                  <button
                    id="back-to-website-btn"
                    onClick={() => setCurrentStep(2)}
                    className="bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/10 px-8 py-3 rounded-xl text-sm font-medium transition-all"
                  >Back</button>
                  <button
                    id="finish-setup-btn"
                    onClick={() => setCurrentStep(4)}
                    className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  >
                    I've Installed It <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ── STEP 4: DONE ─── */}
            {currentStep === 4 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 text-center py-12 flex flex-col items-center">
                <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-600 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(52,211,153,0.5)] mb-8 animate-pulse">
                  <Play className="w-8 h-8 text-white ml-1" />
                </div>
                <h2 className="text-4xl font-semibold mb-4 text-white drop-shadow-md">
                  You're All Set! 🎉
                </h2>
                <p className="text-purple-100/70 text-lg mb-3 max-w-xl mx-auto leading-relaxed">
                  Your AI Voice Agent "<strong>{createdAgent?.name || name}</strong>" is activated and ready to assist your visitors 24/7.
                </p>
                {siteId && (
                  <p className="text-purple-200/50 text-sm mb-8">
                    Trained on your website · Powered by {selectedVoice?.name} voice
                  </p>
                )}
                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    id="try-demo-btn"
                    onClick={() => setCurrentPage("demo")}
                    className="bg-white/[0.05] border border-white/10 hover:bg-white/10 text-white px-8 py-3.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" /> Try Live Demo
                  </button>
                  <button
                    id="go-dashboard-btn"
                    onClick={() => setCurrentPage("/dashboard")}
                    className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white px-8 py-3.5 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(147,51,234,0.4)]"
                  >
                    Go to Dashboard
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
}
