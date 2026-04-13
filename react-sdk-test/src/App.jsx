import React from "react";
import {
  VoiceProvider,
  useVoice,
  VoiceButton,
  VoiceChat,
} from "@antigravity/voice-react";
import "./App.css";

function VoiceInterface() {
  const { isConnected, isSpeaking, start, stop } = useVoice();

  return (
    <div className="voice-interface">
      <div className="status-badge">
        <span className={`dot ${isConnected ? "online" : "offline"}`}></span>
        {isConnected ? "LIVE" : "DISCONNECTED"}
      </div>

      <div className="controls">
        <VoiceButton />
        <div className="labels">
          <h3>Talk to AI</h3>
          <p>
            {isSpeaking
              ? "AI is speaking..."
              : isConnected
                ? "Listening..."
                : "Click to connect"}
          </p>
        </div>
      </div>

      <div className="chat-container">
        <VoiceChat />
      </div>

      {isConnected && (
        <button onClick={stop} className="disconnect-btn">
          End Session
        </button>
      )}
    </div>
  );
}

function App() {
  const config = {
    wsUrl: "ws://localhost:3000/voice",
    apiKey: "sk_live_8f9045a07282598c907b9cfaf2ce7291ceaaea3a94cfe1c2",
  };

  return (
    <div className="app">
      <header>
        <h1>
          Voice AI <span className="highlight">React SDK</span>
        </h1>
        <p>
          This app is powered by the installed{" "}
          <code>@antigravity/voice-react</code> package.
        </p>
      </header>

      <main>
        <VoiceProvider config={config}>
          <VoiceInterface />
        </VoiceProvider>
      </main>

      <footer>
        <p>&copy; 2026 Antigravity. Installable Voice SDK Demo.</p>
      </footer>
    </div>
  );
}

export default App;
