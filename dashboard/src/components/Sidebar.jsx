import React, { useState } from "react";
import {
  Mic,
  LayoutDashboard,
  KeyRound,
  MessageSquare,
  BarChart2,
  Settings,
  User,
  ChevronRight,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { AnimatedBackground } from "./AnimatedSVGBackground";

// --- NAVIGATION ITEM COMPONENT ---
const NavItem = ({ icon: Icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center justify-center md:justify-start md:gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 group z-10 relative
      ${
        active
          ? "bg-gradient-to-r from-purple-600/30 via-purple-500/20 to-transparent border border-purple-400/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_0_20px_rgba(168,85,247,0.2)] text-white overflow-hidden"
          : "text-purple-100/70 hover:text-white hover:bg-white/5 hover:translate-x-1"
      }
    `}
  >
    {/* Active state inner glow */}
    {active && (
      <div className="absolute top-0 left-0 w-1/2 h-full bg-gradient-to-r from-white/10 to-transparent blur-md mix-blend-overlay pointer-events-none" />
    )}

    <Icon
      className={`w-5 h-5 flex-shrink-0 transition-colors ${active ? "text-purple-300 drop-shadow-[0_0_8px_rgba(216,180,254,0.8)]" : "text-purple-200/60 group-hover:text-purple-300"}`}
    />
    <span
      className={`font-medium tracking-wide text-[15px] hidden md:block ${active ? "drop-shadow-[0_0_5px_rgba(255,255,255,0.3)]" : ""}`}
    >
      {label}
    </span>
  </button>
);

export function Sidebar() {
  const [activeItem, setActiveItem] = useState("Voice Agents");

  const navItems = [
    {
      id: "Dashboard",
      icon: LayoutDashboard,
      label: "Dashboard",
      path: "/dashboard",
    },
    {
      id: "Voice Agents",
      icon: Mic,
      label: "Voice Agents",
      path: "/voice-agents",
    },
    { id: "API Keys", icon: KeyRound, label: "API Keys", path: "/api-keys" },
    {
      id: "Conversations",
      icon: MessageSquare,
      label: "Conversations",
      path: "/conversations",
    },
    { id: "Analytics", icon: BarChart2, label: "Analytics", path: "/usage" },
    { id: "Settings", icon: Settings, label: "Settings", path: "/settings" },
  ];

  return (
    <aside className="w-20 md:w-[300px] h-screen sticky top-0 left-0 relative border-r border-white/5 shadow-[20px_0_50px_-10px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden bg-[#0c081f] z-[60] transition-all duration-300">
      <AnimatedBackground />

      <div className="px-4 md:px-8 pt-10 pb-8 flex items-center justify-center md:justify-start gap-3 relative z-10">
        <div className="relative">
          <div className="absolute inset-0 bg-purple-500 blur-xl opacity-40 rounded-full"></div>
          <Mic
            className="w-8 h-8 text-purple-400 drop-shadow-[0_0_8px_rgba(192,132,252,0.8)] relative z-10"
            strokeWidth={2.5}
          />
        </div>
        <span className="text-white text-2xl font-semibold tracking-tight hidden md:block">
          AntiGravity
        </span>
      </div>

      {/* --- MAIN NAVIGATION --- */}
      <nav className="flex-1 px-4 space-y-1 relative z-10">
        {navItems.map((item) => (
          <NavItem
            key={item.id}
            icon={item.icon}
            label={item.label}
            active={activeItem === item.id}
            onClick={() => setActiveItem(item.id)}
          />
        ))}
      </nav>

      <div className="px-4 md:px-6 relative z-10">
        <div className="w-full h-px bg-gradient-to-r from-transparent via-purple-400/20 to-transparent mb-6"></div>

        <div className="flex items-center justify-center md:justify-between px-2 mb-3 cursor-pointer group">
          <div className="flex items-center gap-4 text-purple-100/70 group-hover:text-white transition-colors">
            <User className="w-5 h-5" />
            <span className="font-medium text-[15px] hidden md:block">My Workspace</span>
          </div>
          <div className="w-6 h-6 rounded-full bg-purple-900/40 border border-purple-500/20 flex items-center justify-center group-hover:bg-purple-800/60 transition-colors hidden md:flex">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-300 shadow-[0_0_5px_#d8b4fe]"></div>
          </div>
        </div>

        <button className="w-full flex items-center justify-center md:justify-between px-4 py-3.5 rounded-xl bg-[#1a123a]/60 border border-white/5 hover:bg-[#251952]/80 transition-all duration-300 group">
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-purple-400 flex-shrink-0" />
            <span className="text-white/90 font-medium text-[15px] hidden md:block">
              unrandle
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-purple-200/50 group-hover:text-white transition-colors group-hover:translate-x-0.5 hidden md:block" />
        </button>
      </div>

      {/* --- BOTTOM PROFILE & UPGRADE --- */}
      <div className="p-4 md:p-6 mt-8 relative z-10">
        <div className="flex items-center justify-center md:justify-between mb-5 px-1">
          <div className="flex items-center gap-3 cursor-pointer group">
            <div className="relative">
              <img
                src="https://i.pravatar.cc/150?img=11"
                alt="Admin"
                className="w-10 h-10 md:w-11 md:h-11 rounded-full border border-purple-500/30 object-cover group-hover:border-purple-400 transition-colors relative z-10"
              />
              <div className="absolute inset-0 bg-purple-500/20 rounded-full blur-md group-hover:bg-purple-500/40 transition-colors"></div>
            </div>
            <div className="flex flex-col hidden md:flex">
              <span className="text-white font-medium text-[15px] group-hover:text-purple-100 transition-colors">
                Admin
              </span>
              <span className="text-purple-200/50 text-[13px]">
                My Workspace
              </span>
            </div>
          </div>

          <button className="w-8 h-8 rounded-full bg-[#1e1342] border border-purple-500/20 flex items-center justify-center hover:bg-[#2a1a5e] transition-colors shadow-[0_0_10px_rgba(168,85,247,0.2)] hidden md:flex">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-300 drop-shadow-[0_0_4px_#d8b4fe]"></div>
          </button>
        </div>

        <div className="flex h-11 rounded-xl bg-[#140e2b]/80 backdrop-blur-md border border-white/5 hover:border-purple-500/30 transition-colors overflow-hidden group cursor-pointer shadow-[0_5px_15px_-5px_rgba(0,0,0,0.5)]">
          <button className="flex-1 flex items-center justify-center text-purple-100/90 font-medium text-sm group-hover:bg-purple-500/10 transition-colors">
            <Sparkles className="w-4 h-4 md:hidden text-purple-400" />
            <span className="hidden md:block">Upgrade</span>
          </button>
          <div className="w-px h-full bg-white/5 group-hover:bg-purple-500/20 transition-colors hidden md:block"></div>
          <button className="w-11 flex items-center justify-center text-purple-200/60 group-hover:text-white group-hover:bg-purple-500/10 transition-colors hidden md:flex">
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
