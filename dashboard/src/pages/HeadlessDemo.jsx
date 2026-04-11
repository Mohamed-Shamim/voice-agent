import React from 'react';
import { Layout } from "../components/Layout";
import { VoiceProvider } from "../sdk/react/VoiceProvider";
import { VoiceButton } from "../sdk/react/VoiceButton";
import { VoiceChat } from "../sdk/react/VoiceChat";
import { useVoice } from "../sdk/react/useVoice";

function CustomHeadlessUI() {
  const { isConnected, isSpeaking, start, stop, transcript } = useVoice();
  
  return (
    <div className="p-8 bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Custom Headless UI</h2>
          <p className="text-gray-500 text-sm">Built using the base useVoice hook</p>
        </div>
        <div className={`px-4 py-1 rounded-full text-[10px] font-bold tracking-tighter ${isConnected ? 'bg-green-100 text-green-700 animate-pulse' : 'bg-gray-100 text-gray-600'}`}>
          {isConnected ? 'LIVE' : 'OFFLINE'}
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex gap-4">
          <button 
            onClick={start} 
            disabled={isConnected}
            className="flex-1 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/20"
          >
            Connect
          </button>
          <button 
            onClick={stop} 
            disabled={!isConnected}
            className="flex-1 px-6 py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl transition-all shadow-lg shadow-rose-500/20"
          >
            Disconnect
          </button>
        </div>

        {isConnected && (
          <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl min-h-[100px] flex items-center justify-center border-2 border-dashed border-gray-200 dark:border-gray-700">
             {isSpeaking ? (
                <div className="flex items-center gap-1.5 h-8">
                  <div className="w-1.5 h-4 bg-indigo-500 rounded-full animate-[bounce_1s_infinite_0s]"></div>
                  <div className="w-1.5 h-8 bg-indigo-500 rounded-full animate-[bounce_1s_infinite_0.1s]"></div>
                  <div className="w-1.5 h-6 bg-indigo-500 rounded-full animate-[bounce_1s_infinite_0.2s]"></div>
                  <div className="w-1.5 h-8 bg-indigo-500 rounded-full animate-[bounce_1s_infinite_0.3s]"></div>
                  <div className="w-1.5 h-4 bg-indigo-500 rounded-full animate-[bounce_1s_infinite_0.4s]"></div>
                </div>
             ) : (
                <p className="text-gray-400 text-sm italic text-center px-4">
                  {transcript || 'Silence... waiting for speech'}
                </p>
             )}
          </div>
        )}
      </div>
    </div>
  );
}

export function HeadlessDemo() {
  const config = {
    wsUrl: "ws://localhost:3000/voice",
    apiKey: "demo-key",
  };

  return (
    <Layout>
      <VoiceProvider config={config}>
        <div className="max-w-6xl mx-auto py-12 px-4">
          <div className="mb-12 text-center">
            <h1 className="text-4xl font-black text-gray-900 dark:text-white mb-4 tracking-tight">React SDK <span className="text-indigo-600">Headless</span></h1>
            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Our SDK provides the logic, you provide the pixels. This demo uses the exact same `useVoice` hook for three different UI implementations.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 flex flex-col gap-8">
               <section>
                 <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Option 1: Quick Connect Component</h3>
                 <div className="p-20 bg-white dark:bg-gray-900 rounded-3xl flex justify-center border border-gray-200 dark:border-gray-800 shadow-sm">
                   <VoiceButton />
                 </div>
               </section>
               
               <CustomHeadlessUI />
            </div>

            <section className="h-[700px] flex flex-col">
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Option 2: Chat Experience</h3>
              <div className="flex-1 min-h-0">
                <VoiceChat />
              </div>
            </section>
          </div>
        </div>
      </VoiceProvider>
    </Layout>
  );
}

export default HeadlessDemo;
