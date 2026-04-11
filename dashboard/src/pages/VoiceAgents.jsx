import React, { useContext } from "react";
import {
  Mic,
  Bell,
  ChevronDown,
  Search,
  Plus,
  Wand2,
  CheckCircle2,
  Play,
  Trash2,
  Edit2,
  Globe,
  Code,
  Star,
  Link,
  Cpu,
  MoreHorizontal,
} from "lucide-react";
import AppContext from "../context/AppContext";
import { ThreeBackground } from "../components/ThreeBackground";
import { BackgroundWaves } from "../components/BackgroundWaves";

// --- Reusable UI Components ---

const GlassCard = ({ children, className = "" }) => (
  <div
    className={`bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] ${className}`}
  >
    {children}
  </div>
);

const GhostButton = ({ children, className = "", icon: Icon }) => (
  <button
    className={`flex items-center justify-center gap-2 bg-white/[0.05] hover:bg-white/10 border border-white/10 rounded-lg transition-colors text-sm text-purple-200 ${className}`}
  >
    {Icon && <Icon size={14} className="text-purple-300" />}
    {children}
  </button>
);

const Badge = ({ children, active }) => (
  <span
    className={`px-3 py-1 rounded-full text-xs transition-colors cursor-pointer border ${
      active
        ? "bg-purple-600/30 border-purple-500/50 text-white"
        : "bg-white/[0.03] border-white/10 text-purple-200/70 hover:bg-white/10"
    }`}
  >
    {children}
  </span>
);

// --- Data ---
// Static mock data for display when empty or for tags
const capabilities = [
  {
    icon: Star,
    title: "Personality Customization",
    desc: "Tune your AI's tone or responses to match your brand.",
    color: "fuchsia",
  },
  {
    icon: Link,
    title: "Website integration",
    desc: "Embed your voice agent on your site in minutes.",
    color: "purple",
  },
  {
    icon: Cpu,
    title: "API Ready",
    desc: "Seamlessly integrate speech with backend services.",
    color: "indigo",
  },
  {
    icon: Code,
    title: "Connect API",
    desc: "Seamlessly integrate voice-functions into your backend.",
    color: "blue",
  },
];

const activities = [
  {
    user: "Ava",
    role: "Sales Agent",
    action: "switched to Professional tone.",
    time: "10 minutes ago",
    img: "https://i.pravatar.cc/150?img=5",
  },
  {
    user: "Milo",
    role: "Customer Support",
    action: "created.",
    time: "2 days ago",
    img: "https://i.pravatar.cc/150?img=11",
  },
  {
    user: "User",
    role: "",
    action: "chatted with Ethan, Website Greeter.",
    time: "5 days ago",
    img: "https://i.pravatar.cc/150?img=33",
  },
];

// --- Main Page Component ---

export default function VoiceAgents() {
  const context = useContext(AppContext);
  
  // Robust check for context
  if (!context) {
    console.error("VoiceAgents must be used within an AppProvider");
    return null;
  }

  const { agents, deleteAgent, loading, setCurrentPage } = context;

  return (
    <div className="min-h-screen bg-[#0B0A1F] text-white font-sans overflow-x-hidden selection:bg-purple-500/30">
      <BackgroundWaves />
      {/* Background Ambient Gradients & ThreeJS */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Soft cosmic waves approximation - keep as base */}
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-purple-900/20 via-[#1A103D]/80 to-[#0B0A1F]"></div>

        {/* Three.js Particle Effect */}
        <ThreeBackground />

        {/* Wavy overlay pattern */}
        <div
          className="absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 50%, transparent 20%, #0B0A1F 100%), repeating-radial-gradient(circle at 100% 100%, transparent 0, transparent 40px, rgba(168, 85, 247, 0.1) 40px, rgba(168, 85, 247, 0.1) 80px)`,
          }}
        ></div>
      </div>

      <div className="relative z-10 max-w-[1400px] mx-auto p-4 md:p-6 lg:p-8">
        {/* --- Page Header & CTA --- */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-[32px] font-light tracking-wide mb-2 text-white">
              Create and manage your custom AI voice agents
            </h1>
            <p className="text-purple-200/60 text-sm">
              Choose specific roles & personalities that best suit your business
              needs.
            </p>
          </div>
          <button 
            onClick={() => setCurrentPage("setup")}
            className="flex items-center gap-2 bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:from-purple-400 hover:to-fuchsia-400 px-5 py-2.5 rounded-xl text-sm font-medium shadow-[0_0_20px_rgba(232,121,249,0.3)] transition-all whitespace-nowrap border border-white/20"
          >
            <Plus size={18} />
            New AI Agent
          </button>
        </div>

        {/* --- Filters Bar --- */}
        <GlassCard className="mb-8 p-2 flex flex-col sm:flex-row justify-between gap-4">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={16}
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-purple-200/50"
              />
              <input
                type="text"
                placeholder="Search agents..."
                className="w-full bg-white/[0.02] border border-white/5 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder:text-purple-200/40 focus:outline-none focus:border-purple-500/50 transition-colors"
              />
            </div>
            <button className="flex items-center gap-2 bg-white/[0.05] border border-white/10 px-4 py-2 rounded-lg text-sm text-purple-200 hover:bg-white/10 transition-colors whitespace-nowrap">
              All Agents
              <ChevronDown size={14} className="opacity-70" />
            </button>
          </div>
          <button className="flex items-center gap-2 bg-white/[0.02] border border-transparent hover:border-white/10 px-4 py-2 rounded-lg text-sm text-purple-200/70 hover:text-white transition-colors">
            Last 30 Days
            <ChevronDown size={14} className="opacity-70" />
          </button>
        </GlassCard>

        {/* --- Agent Cards Grid --- */}
        {loading.agents ? (
          <div className="flex justify-center items-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
          </div>
        ) : agents.length === 0 ? (
          <GlassCard className="p-12 text-center mb-8">
            <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
               <Mic size={24} className="text-purple-400" />
            </div>
            <h3 className="text-xl font-medium mb-2">No Agents Found</h3>
            <p className="text-purple-200/50 mb-6">Create your first AI voice agent to get started.</p>
            <button 
                onClick={() => setCurrentPage("setup")}
                className="bg-purple-600 hover:bg-purple-500 px-6 py-2 rounded-xl"
            >
                Create Agent
            </button>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {agents.map((agent) => (
              <GlassCard
                key={agent.id}
                className="p-5 flex flex-col group hover:border-purple-500/30 transition-colors"
              >
                {/* Header Info */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <img
                        src={agent.img || `https://ui-avatars.com/api/?name=${agent.name}&background=4C1D95&color=fff`}
                        alt={agent.name}
                        className="w-12 h-12 rounded-full border-2 border-purple-500/30 object-cover"
                      />
                      {/* Subtle glow behind avatar */}
                      <div className="absolute inset-0 bg-purple-500/20 rounded-full blur-md -z-10"></div>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white tracking-wide">
                        {agent.name}
                      </h3>
                      <div className="text-sm text-purple-200/60 leading-tight mt-0.5">
                        <p className="font-medium text-purple-100">
                          {agent.role}
                        </p>
                        <p className="flex items-center gap-1 mt-0.5 text-xs text-purple-200/40">
                          {agent.useCase}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button className="w-7 h-7 rounded bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-purple-200/70 hover:text-white transition-colors border border-white/5">
                      <Edit2 size={13} />
                    </button>
                    <button 
                        onClick={() => deleteAgent(agent.id)}
                        className="w-7 h-7 rounded bg-white/[0.05] hover:bg-red-500/20 flex items-center justify-center text-purple-200/70 hover:text-red-400 transition-colors border border-white/5"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {/* Tone Tag */}
                <div className="mt-2 bg-white/[0.02] border border-white/[0.03] rounded-xl p-3">
                  <p className="text-xs text-purple-200/50 mb-2.5">Tone:</p>
                  <div className="flex flex-wrap gap-2">
                    <Badge active={true}>
                      {agent.tone}
                    </Badge>
                  </div>
                </div>
                <div className="flex-grow"></div> {/* Spacer */}
                {/* Actions */}
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between text-xs border-b border-white/[0.05] pb-3">
                    <div className="flex items-center gap-1.5 text-purple-200/80">
                      <CheckCircle2 size={14} className="text-purple-400" />
                      Active Since {new Date(agent.createdAt).toLocaleDateString()}
                    </div>

                    <button className="flex items-center gap-1.5 bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/30 px-3 py-1.5 rounded-lg text-purple-300 transition-colors">
                        <Play size={12} className="fill-current" /> Test
                    </button>
                  </div>

                  {/* Secondary Actions */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <GhostButton icon={Globe} className="py-2.5">
                      Setup
                    </GhostButton>
                    <GhostButton icon={Code} className="py-2.5">
                      Connect
                    </GhostButton>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        )}

        {/* --- Bottom Section (Capabilities + Activity) --- */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.8fr_1fr] gap-6">
          {/* Capabilities Panel */}
          <GlassCard className="p-6 relative overflow-hidden group">
            {/* Decorative subtle gradient swoop inside card */}
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 via-transparent to-transparent opacity-50"></div>

            <div className="relative z-10">
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-lg font-semibold text-white tracking-wide">
                  AI Agent Capabilities
                </h2>
                <MoreHorizontal size={20} className="text-purple-200/50" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-white/5">
                {capabilities.map((cap, i) => (
                  <div
                    key={i}
                    className={`pt-4 sm:pt-0 ${i !== 0 ? "sm:pl-6" : ""} flex flex-col items-center text-center lg:items-start lg:text-left`}
                  >
                    <div className="mb-4 relative">
                      {/* Glow effect under icon */}
                      <div
                        className={`absolute inset-0 bg-${cap.color}-500/30 rounded-full blur-md`}
                      ></div>
                      <div className="w-12 h-12 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center relative z-10">
                        <cap.icon size={20} className="text-purple-100" />
                      </div>
                    </div>
                    <h3 className="text-sm font-semibold text-white mb-2">
                      {cap.title}
                    </h3>
                    <p className="text-xs text-purple-200/50 leading-relaxed">
                      {cap.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-8 flex justify-end pt-4 border-t border-white/[0.05]">
                <button className="bg-white/[0.05] hover:bg-white/10 border border-white/10 px-5 py-2 rounded-xl text-sm text-purple-200 transition-colors shadow-sm">
                  Read Docs &gt;
                </button>
              </div>
            </div>
          </GlassCard>

          {/* Recent Activity Panel */}
          <GlassCard className="p-6 flex flex-col h-full relative overflow-hidden">
            <div className="absolute bottom-0 right-0 w-32 h-32 bg-purple-600/10 rounded-full blur-3xl -z-10"></div>

            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold text-white tracking-wide">
                Recent Activity
              </h2>
              <MoreHorizontal size={20} className="text-purple-200/50" />
            </div>

            <div className="space-y-6 flex-grow">
              {activities.map((act, i) => (
                <div key={i} className="flex gap-4 items-start relative group">
                  {/* Connecting line for timeline effect (subtle) */}
                  {i !== activities.length - 1 && (
                    <div className="absolute left-4 top-10 bottom-[-24px] w-[1px] bg-white/5 group-hover:bg-purple-500/20 transition-colors"></div>
                  )}

                  <img
                    src={act.img}
                    alt={act.user}
                    className="w-8 h-8 rounded-full border border-purple-500/30 z-10 bg-[#1A103D]"
                  />

                  <div className="flex-1 flex flex-col sm:flex-row justify-between gap-1 sm:gap-4 text-sm mt-1">
                    <p className="text-purple-200/70 leading-snug">
                      <span className="font-semibold text-white">
                        {act.user}
                      </span>
                      {act.role && (
                        <span className="text-purple-300">, {act.role}</span>
                      )}{" "}
                      {act.action}
                    </p>
                    <span className="text-xs text-purple-200/40 whitespace-nowrap mt-1 sm:mt-0">
                      {act.time}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <button className="w-full mt-6 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/20 py-3 rounded-xl text-sm text-purple-200 transition-colors flex justify-center items-center gap-2">
              View More &gt;
            </button>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
