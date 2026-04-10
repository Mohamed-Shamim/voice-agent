import React from "react";

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 bg-white/70 dark:bg-gray-950/70 backdrop-blur-md border-b border-gray-200/50 dark:border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
              <span className="text-white font-bold text-xs ring-1 ring-white/30 rounded px-1">VA</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              Voice<span className="premium-gradient-text text-blue-600 dark:text-blue-400">Agent</span>
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse mr-2" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                System Active
              </span>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
