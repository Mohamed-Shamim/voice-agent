import React from "react";
import { Layout } from "../components/Layout";
import VoiceAgentDemo from "../components/VoiceAgentDemo";

export function Demo() {
  return (
    <Layout>
      {/* Page Header */}
      <div className="mb-6 px-2">
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl">🎙️</span>
          <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
            Try Your AI Voice Agent
          </h1>
        </div>
        <p className="text-gray-400 text-sm ml-10">
          Speak naturally — your AI agent connects automatically and responds in real-time.
        </p>
      </div>

      {/* Demo Component */}
      <VoiceAgentDemo />
    </Layout>
  );
}
