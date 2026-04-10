import React from "react";
import {
  Mic,
  Bell,
  ChevronDown,
  MoreHorizontal,
  Copy,
  Trash2,
  Edit2,
  HelpCircle,
  Activity,
  MessageSquare,
  Key,
  Clock,
  Zap,
  Play,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ThreeBackground } from "../components/ThreeBackground";

// --- MOCK DATA ---
const chartData = [
  { name: "Mon", conversations: 100, minutes: 200 },
  { name: "Tue", conversations: 150, minutes: 280 },
  { name: "Wed", conversations: 220, minutes: 190 },
  { name: "Thu", conversations: 180, minutes: 350 },
  { name: "Fri", conversations: 400, minutes: 1200 },
  { name: "Sat", conversations: 280, minutes: 450 },
  { name: "Sun", conversations: 320, minutes: 550 },
];

const statsData = [
  { label: "Total API Keys", value: "8", icon: Key, color: "text-violet-400" },
  {
    label: "Conversations Today",
    value: "256",
    icon: MessageSquare,
    color: "text-fuchsia-400",
  },
  {
    label: "Minutes Used",
    value: "12,340",
    icon: Clock,
    color: "text-purple-400",
  },
  {
    label: "TTS Characters",
    value: "480,500",
    icon: Zap,
    color: "text-pink-400",
  },
];

const activeAgents = [
  {
    name: "Ava, Assistant",
    role: "persuasive sales assistant",
    provider: "ElevenLabs",
    avatar: "https://ui-avatars.com/api/?name=Ava&background=4C1D95&color=fff",
  },
  {
    name: "Milo, Concer",
    role: "Calm support assistant",
    provider: "OpenAI",
    avatar: "https://ui-avatars.com/api/?name=Milo&background=831843&color=fff",
  },
  {
    name: "Ethan, Website greeter",
    role: "Friendly website greeter",
    provider: "Deepgram MPC",
    avatar:
      "https://ui-avatars.com/api/?name=Ethan&background=312E81&color=fff",
  },
];

const recentActivity = [
  { text: "New API key created", time: "5 mins ago", icon: Key },
  { text: "Switched to Sales Assistant", time: "20 mins ago", icon: Activity },
  {
    text: "Conversation with Website Gre...",
    time: "1 hour ago",
    icon: MessageSquare,
  },
  { text: "TTS request completed", time: "3 hours ago", icon: Zap },
];

// --- REUSABLE COMPONENTS ---
const GlassCard = ({ children, className = "" }) => (
  <div
    className={`bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl ${className}`}
  >
    {children}
  </div>
);

const GradientButton = ({ children, className = "" }) => (
  <button
    className={`bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-medium rounded-lg transition-all duration-300 ${className}`}
  >
    {children}
  </button>
);

// --- MAIN LAYOUT COMPONENTS ---
const Navbar = () => (
  <nav className="flex items-center justify-between py-4 px-6 border-b border-white/10 bg-[#0B0A1F]/80 backdrop-blur-md sticky top-0 z-50">
    <div className="flex items-center gap-3">
      <div className="p-2 bg-violet-600/20 rounded-lg border border-violet-500/30">
        <Mic className="w-5 h-5 text-violet-400" />
      </div>
      <span className="font-semibold text-lg text-white">
        Instantly make your website talk
      </span>
    </div>

    <div className="hidden md:flex items-center gap-8 text-sm text-gray-400">
      <a href="#" className="text-white border-b-2 border-violet-500 pb-1">
        Dashboard
      </a>
      <a href="#" className="hover:text-white transition-colors">
        Usage
      </a>
      <a href="#" className="hover:text-white transition-colors">
        Agents
      </a>
      <a href="#" className="hover:text-white transition-colors">
        Setup Wizard
      </a>
    </div>

    <div className="flex items-center gap-5">
      <button className="relative text-gray-400 hover:text-white transition-colors">
        <Bell className="w-5 h-5" />
        <span className="absolute top-0 right-0 w-2 h-2 bg-pink-500 rounded-full"></span>
      </button>
      <div className="flex items-center gap-2">
        <img
          src="https://ui-avatars.com/api/?name=Admin&background=8B5CF6&color=fff"
          alt="User"
          className="w-8 h-8 rounded-full"
        />
        <span className="text-sm text-gray-200">Admin</span>
      </div>
      <GradientButton className="px-4 py-2 text-sm shadow-[0_0_15px_rgba(168,85,247,0.4)]">
        Upgrade
      </GradientButton>
    </div>
  </nav>
);

const StatsSection = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
    {statsData.map((stat, idx) => (
      <GlassCard
        key={idx}
        className="p-4 flex items-center justify-between group hover:bg-white/10 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg bg-white/5 ${stat.color}`}>
            <stat.icon className="w-5 h-5" />
          </div>
          <span className="text-sm text-gray-400">{stat.label}</span>
        </div>
        <span className="text-xl font-bold text-white">{stat.value}</span>
      </GlassCard>
    ))}
  </div>
);

const HeroSection = () => (
  <GlassCard className="p-6 relative overflow-hidden group">
    {/* Background Waves Simulation */}
    <div className="absolute inset-0 opacity-30 pointer-events-none">
      <div className="absolute top-[40%] -left-[10%] w-[120%] h-64 bg-violet-600/20 blur-[80px] rounded-[100%]"></div>
      <div className="absolute bottom-0 right-0 w-96 h-64 bg-fuchsia-600/20 blur-[80px] rounded-[100%]"></div>
    </div>

    <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Left side */}
      <div className="flex flex-col justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white mb-2">
            Try Your AI Voice Agent
          </h2>
          <p className="text-sm text-gray-400 mb-6">
            Speak to your live AI. Ask any question, see how it replies.
          </p>

          <div className="mb-8">
            <label className="block text-xs text-gray-400 mb-2">Key Name</label>
            <input
              type="text"
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-violet-500 transition-colors"
            />
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-6">
          <button className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-[0_0_40px_rgba(168,85,247,0.6)] hover:scale-105 transition-transform duration-300">
            <Mic className="w-8 h-8 text-white" />
          </button>
          <div className="mt-6 bg-white/5 border border-white/10 rounded-full px-6 py-2 text-xs text-gray-300">
            Speak to your live AI. Ask any question, see how it replies.
          </div>
        </div>
      </div>

      {/* Right side - Chat Preview */}
      <div className="bg-[#0B0A1F]/40 border border-white/5 rounded-xl p-5 flex flex-col gap-4 relative">
        <div className="flex items-start gap-3">
          <img
            src={activeAgents[0].avatar}
            alt="AI"
            className="w-8 h-8 rounded-full border border-violet-500/50"
          />
          <div className="bg-white/10 text-sm text-gray-200 px-4 py-2 rounded-2xl rounded-tl-sm max-w-[80%]">
            How can I help you today?
          </div>
          <div className="ml-auto flex gap-1 items-center bg-white/5 rounded-lg px-2 py-1 h-fit">
            <span className="w-1 h-3 bg-violet-400 rounded-full animate-pulse"></span>
            <span className="w-1 h-4 bg-violet-400 rounded-full animate-pulse delay-75"></span>
            <span className="w-1 h-2 bg-violet-400 rounded-full animate-pulse delay-150"></span>
          </div>
        </div>

        <div className="flex items-start gap-3 flex-row-reverse">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-500 p-[1px]">
            <div className="w-full h-full bg-[#13112E] rounded-full flex items-center justify-center">
              <div className="w-3 h-3 bg-fuchsia-400 rotate-45"></div>
            </div>
          </div>
          <div className="bg-gradient-to-r from-violet-600/30 to-fuchsia-600/30 border border-violet-500/20 text-sm text-white px-4 py-2 rounded-2xl rounded-tr-sm max-w-[80%]">
            Do you offer a money-back guarantee?
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-8 h-8" /> {/* Spacer */}
          <div className="bg-white/10 text-sm text-gray-200 px-4 py-3 rounded-2xl rounded-tl-sm max-w-[80%]">
            Yes, we offer a 30-day money-back guarantee on all purchases.
          </div>
        </div>
      </div>
    </div>
  </GlassCard>
);

const ChartSection = () => (
  <GlassCard className="p-6">
    <div className="flex items-center justify-between mb-6">
      <h3 className="font-semibold text-white">Generate New API Key</h3>
      <div className="flex items-center gap-2 bg-white/5 p-1 rounded-lg border border-white/10">
        <button className="px-3 py-1 text-xs text-white bg-white/10 rounded-md">
          Daily
        </button>
        <button className="px-3 py-1 text-xs text-gray-400 hover:text-white transition-colors">
          Weekly
        </button>
        <button className="px-3 py-1 text-xs text-gray-400 hover:text-white transition-colors">
          Monthly
        </button>
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <button className="p-1 text-gray-400 hover:text-white">
          <ChevronDown className="w-4 h-4" />
        </button>
        <button className="p-1 text-gray-400 hover:text-white">
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </div>

    <div className="flex items-center gap-6 mb-4 px-2">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-fuchsia-500"></div>
        <span className="text-xs text-gray-400">Conversations</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-violet-500"></div>
        <span className="text-xs text-gray-400">Minutes Used</span>
      </div>
    </div>

    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <defs>
            <linearGradient id="colorFuchsia" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#d946ef" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#d946ef" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorViolet" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#ffffff10"
            vertical={false}
          />
          <XAxis
            dataKey="name"
            stroke="#ffffff40"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            dy={10}
          />
          <YAxis
            stroke="#ffffff40"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            dx={-10}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#13112E",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "8px",
            }}
            itemStyle={{ color: "#fff" }}
          />
          <Line
            type="monotone"
            dataKey="minutes"
            stroke="#8b5cf6"
            strokeWidth={3}
            dot={{ fill: "#8b5cf6", strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, fill: "#fff", stroke: "#8b5cf6" }}
          />
          <Line
            type="monotone"
            dataKey="conversations"
            stroke="#d946ef"
            strokeWidth={3}
            dot={{ fill: "#d946ef", strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, fill: "#fff", stroke: "#d946ef" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </GlassCard>
);

const ApiKeyManagement = () => (
  <GlassCard className="overflow-hidden">
    <div className="p-5 flex items-center justify-between border-b border-white/10 bg-white/[0.02]">
      <h3 className="font-semibold text-white text-sm">API Key Management</h3>
      <div className="flex items-center gap-8 text-xs text-gray-400">
        <span>Created</span>
        <span>Actions</span>
        <button className="flex items-center gap-1 text-gray-300 hover:text-white bg-white/5 px-3 py-1.5 rounded-lg border border-white/10 transition-colors">
          View All Keys <ChevronDown className="w-3 h-3 -rotate-90" />
        </button>
      </div>
    </div>

    <div className="p-5 flex items-center justify-between border-b border-white/5 hover:bg-white/5 transition-colors group">
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-300 font-mono bg-white/5 px-2 py-1 rounded">
          sk_live_a47404...
        </span>
        <button className="text-violet-400 hover:text-violet-300">
          <Copy className="w-3 h-3" />
        </button>
      </div>
      <div className="flex items-center gap-10">
        <span className="text-xs text-gray-400">My Test Key</span>
        <span className="text-xs text-gray-400">04/12/2026</span>
        <div className="flex items-center gap-3">
          <button className="text-xs text-violet-400 hover:text-violet-300">
            Edit
          </button>
          <span className="text-white/20">|</span>
          <button className="text-xs text-pink-400 hover:text-pink-300">
            Delete
          </button>
        </div>
        <span className="text-xs text-gray-500 w-16 text-right">
          3 mins ago
        </span>
      </div>
    </div>

    <div className="p-5 flex items-center justify-between bg-black/20 hover:bg-white/5 transition-colors">
      <div className="text-xs font-mono text-gray-400 overflow-hidden text-ellipsis whitespace-nowrap max-w-[50%]">
        <span className="text-pink-400">&lt;script</span>{" "}
        <span className="text-violet-300">src</span>
        ="https://cdn.yourvoice.ai/widget.js"{" "}
        <span className="text-violet-300">data-api-key</span>="sk_live_xxxx"
        <span className="text-pink-400">&gt;&lt;/script&gt;</span>
      </div>
      <div className="flex items-center gap-10">
        <span className="text-xs text-gray-400 invisible">My Test Key</span>
        <span className="text-xs text-gray-400">04/12/2026</span>
        <div className="flex items-center gap-3">
          <button className="text-xs text-violet-400 hover:text-violet-300">
            Edit
          </button>
          <span className="text-white/20">|</span>
          <button className="text-xs text-pink-400 hover:text-pink-300">
            Delete
          </button>
        </div>
        <GradientButton className="px-4 py-1.5 text-xs">
          Copy Script
        </GradientButton>
      </div>
    </div>
  </GlassCard>
);

const ActiveAgentsSidebar = () => (
  <GlassCard className="p-5">
    <div className="flex items-center justify-between mb-5">
      <h3 className="font-semibold text-white">Active Voice Agents</h3>
      <button className="text-gray-400 hover:text-white transition-colors">
        <MoreHorizontal className="w-5 h-5" />
      </button>
    </div>
    <div className="space-y-4 mb-6">
      {activeAgents.map((agent, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 hover:border-white/10 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <img
              src={agent.avatar}
              alt={agent.name}
              className="w-10 h-10 rounded-full"
            />
            <div>
              <p className="text-sm font-medium text-gray-200">{agent.name}</p>
              <p className="text-xs text-gray-500">{agent.role}</p>
            </div>
          </div>
          <span className="text-[10px] text-gray-400 uppercase tracking-wider">
            {agent.provider}
          </span>
        </div>
      ))}
    </div>
    <button className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-sm text-gray-300 rounded-lg border border-white/10 transition-colors flex items-center justify-center gap-2">
      Manage Agents <ChevronDown className="w-4 h-4 -rotate-90" />
    </button>
  </GlassCard>
);

const RecentActivitySidebar = () => (
  <GlassCard className="p-5">
    <h3 className="font-semibold text-white mb-5">Recent Activity</h3>
    <div className="space-y-5 mb-6 relative before:absolute before:inset-0 before:ml-[11px] before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-white/10 before:to-transparent">
      {recentActivity.map((activity, idx) => (
        <div
          key={idx}
          className="relative flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4 z-10">
            <div className="w-6 h-6 rounded-full bg-violet-600/20 border border-violet-500/50 flex items-center justify-center shrink-0">
              <activity.icon className="w-3 h-3 text-violet-400" />
            </div>
            <p className="text-xs text-gray-300">{activity.text}</p>
          </div>
          <span className="text-[10px] text-gray-500 whitespace-nowrap">
            {activity.time}
          </span>
        </div>
      ))}
    </div>
    <button className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-sm text-gray-300 rounded-lg border border-white/10 transition-colors flex items-center justify-center gap-2">
      View All Keys <ChevronDown className="w-4 h-4 -rotate-90" />
    </button>
  </GlassCard>
);

const SetupHelpSidebar = () => (
  <GlassCard className="p-5 relative overflow-hidden group">
    <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-fuchsia-600/20 blur-2xl rounded-full"></div>
    <div className="flex justify-between items-start relative z-10">
      <div className="max-w-[70%]">
        <h3 className="font-semibold text-white mb-2">Setup On Your Website</h3>
        <p className="text-xs text-gray-400 mb-4 leading-relaxed">
          Need help? If you have any questions, expert assistance is available.
        </p>
        <GradientButton className="px-5 py-2 text-sm flex items-center gap-2">
          Get Help <ChevronDown className="w-4 h-4 -rotate-90" />
        </GradientButton>
      </div>
      <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center shadow-[0_0_20px_rgba(217,70,239,0.2)]">
        <HelpCircle className="w-6 h-6 text-fuchsia-400" />
      </div>
    </div>
  </GlassCard>
);

// --- APP ENTRY POINT ---
export default function Dashboard() {
  return (
    <div className="min-h-screen  font-sans selection:bg-violet-500/30 relative overflow-hidden">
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

      {/* Global Background Gradients */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-violet-600/10 blur-[150px] rounded-full"></div>
        <div className="absolute top-[40%] right-[0%] w-[30%] h-[40%] bg-fuchsia-600/10 blur-[150px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[20%] w-[40%] h-[40%] bg-indigo-600/10 blur-[150px] rounded-full"></div>
      </div>

      <div className="relative z-10">
        <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left Main Content Column */}
            <div className="xl:col-span-8 flex flex-col gap-6">
              <StatsSection />
              <HeroSection />
              <ChartSection />
              <ApiKeyManagement />
            </div>

            {/* Right Sidebar Column */}
            <div className="xl:col-span-4 flex flex-col gap-6">
              <ActiveAgentsSidebar />
              <RecentActivitySidebar />
              <SetupHelpSidebar />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
