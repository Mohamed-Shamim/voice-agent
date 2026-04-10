import { Bell } from "lucide-react";
import React from "react";

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 bg-white/70 dark:bg-gray-950/70 backdrop-blur-md border-b border-gray-200/50 dark:border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
              <span className="text-white font-bold text-xs ring-1 ring-white/30 rounded px-1">
                VA
              </span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              Voice
              <span className="premium-gradient-text text-blue-600 dark:text-blue-400">
                Agent
              </span>
            </h1>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-purple-200/70">
            <a href="#" className="hover:text-white transition-colors">
              Dashboard
            </a>
            <a href="#" className="hover:text-white transition-colors">
              Usage
            </a>
            <a
              href="#"
              className="text-white border-b-2 border-purple-500 pb-1"
            >
              Agents
            </a>
            <a href="#" className="hover:text-white transition-colors">
              Setup Wizard
            </a>
          </nav>

          <div className="flex items-center gap-6">
            <button className="relative text-purple-200/70 hover:text-white transition-colors">
              <Bell size={20} />
              <span className="absolute top-0 right-0 w-2 h-2 bg-fuchsia-500 rounded-full"></span>
            </button>
            <div className="flex items-center gap-3">
              <img
                src="https://i.pravatar.cc/150?img=68"
                alt="Admin"
                className="w-8 h-8 rounded-full border border-purple-500/50"
              />
              <span className="text-sm font-medium hidden sm:block">Admin</span>
            </div>
            <button className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 px-5 py-2 rounded-full text-sm font-semibold shadow-[0_0_20px_rgba(124,58,237,0.3)] transition-all border border-white/10">
              Upgrade
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
