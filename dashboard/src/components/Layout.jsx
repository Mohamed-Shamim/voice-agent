import React from "react";
import { BackgroundWaves } from "./BackgroundWaves";

export function Layout({ children }) {
  return (
    <div className="min-h-screen mesh-background transition-colors duration-500">
      <BackgroundWaves />
      <div className="max-w-7xl mx-auto z-[20] px-4 sm:px-6 lg:px-8 py-8">
        <main className="animate-in fade-in slide-in-from-bottom-4 duration-700">
          {children}
        </main>
      </div>
    </div>
  );
}
