import React, { useState, useContext } from "react";
import AppContext from "../context/AppContext";
import {
  Mic,
  Bell,
  ChevronRight,
  Play,
  Volume2,
  User,
  Link2,
} from "lucide-react";
import { BackgroundWaves } from "../components/BackgroundWaves";

// --- STYLING CONSTANTS ---
const GLASS_PANEL =
  "bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] relative overflow-hidden";
const TEXT_MUTED = "text-purple-100/60";

const Header = () => (
  <header className="flex items-center justify-between py-5 px-8 relative z-10 border-b border-white/5">
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.5)]">
        <Mic className="w-4 h-4 text-white" />
      </div>
      <span className="text-white font-semibold text-lg tracking-wide">
        Setup Your AI Voice Agent
      </span>
    </div>

    <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
      <a
        href="#"
        className={`${TEXT_MUTED} hover:text-white transition-colors`}
      >
        Dashboard
      </a>
      <a
        href="#"
        className={`${TEXT_MUTED} hover:text-white transition-colors`}
      >
        Usage
      </a>
      <a
        href="#"
        className={`${TEXT_MUTED} hover:text-white transition-colors`}
      >
        Agents
      </a>
      <div className="relative">
        <a href="#" className="text-white pb-1">
          Setup Wizard
        </a>
        <div className="absolute -bottom-6 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-purple-500 to-transparent"></div>
      </div>
    </nav>

    <div className="flex items-center gap-6">
      <button className={`${TEXT_MUTED} hover:text-white transition-colors`}>
        <Bell className="w-5 h-5" />
      </button>
      <div className="flex items-center gap-2 cursor-pointer">
        <img
          src="https://i.pravatar.cc/150?img=11"
          alt="Admin"
          className="w-8 h-8 rounded-full border border-white/20"
        />
        <span className="text-white text-sm font-medium">Admin</span>
      </div>
      <button className="px-5 py-2 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-medium hover:opacity-90 transition-opacity shadow-[0_0_15px_rgba(147,51,234,0.4)]">
        Upgrade
      </button>
    </div>
  </header>
);

const Stepper = () => {
  const steps = [
    { num: 1, label: "Create Agent", active: true },
    { num: 2, label: "Connect Website", active: false },
    { num: 3, label: "Install Script", active: false },
    { num: 4, label: "Talk To AI", active: false },
  ];

  return (
    <div className="flex items-center justify-center max-w-3xl mx-auto mb-12 relative z-10">
      {steps.map((step, idx) => (
        <React.Fragment key={step.num}>
          <div className="flex flex-col items-center relative group cursor-pointer">
            <div
              className={`flex items-center gap-2.5 px-2 py-1 ${step.active ? "opacity-100" : "opacity-50"}`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold
                ${
                  step.active
                    ? "bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-[0_0_10px_rgba(168,85,247,0.5)]"
                    : "bg-white/5 border border-white/20 text-white"
                }`}
              >
                {step.num}
              </div>
              <span
                className={`text-sm ${step.active ? "text-white font-medium" : "text-white"}`}
              >
                {step.label}
              </span>
            </div>
            {/* Active underline glow */}
            {step.active && (
              <div className="absolute -bottom-3 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-purple-400 to-transparent shadow-[0_0_10px_rgba(168,85,247,0.8)]"></div>
            )}
          </div>

          {/* Connector Line */}
          {idx < steps.length - 1 && (
            <div className="w-16 h-px bg-white/10 mx-2"></div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

// --- REUSABLE FORM COMPONENTS ---
const Label = ({ children }) => (
  <label className="block text-purple-100/70 text-sm mb-3 font-medium">
    {children}
  </label>
);

const SelectButton = ({ active, children, onClick, icon: Icon }) => (
  <button
    onClick={onClick}
    className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm transition-all duration-300
      ${
        active
          ? "bg-gradient-to-r from-purple-600/90 to-purple-800/90 border border-purple-500/50 text-white shadow-[0_0_15px_rgba(147,51,234,0.3)]"
          : "bg-white/[0.03] border border-white/10 text-white/70 hover:bg-white/10"
      }`}
  >
    {Icon && <Icon className="w-4 h-4" />}
    {children}
  </button>
);

export default function SetupWizard() {
  const { addAgent, setCurrentPage } = useContext(AppContext);
  
  const [name, setName] = useState("My Sales Assistant");
  const [activeUseCase, setActiveUseCase] = useState("Sales");
  const [instructions, setInstructions] = useState("You are a helpful sales assistant...");
  const [activeVoice, setActiveVoice] = useState("Ava (Female)");

  const handleCreate = async () => {
    const agentData = {
      name,
      role: activeUseCase,
      voice: activeVoice,
      tone: "Professional", // Default for now
      instructions: instructions
    };
    
    const success = await addAgent(agentData);
    if (success) {
      setCurrentPage("agents");
    }
  };

  return (
    <div className="min-h-screen font-sans overflow-x-hidden selection:bg-purple-500/30 text-white">
      <BackgroundWaves />

      <main className="max-w-6xl mx-auto px-6 py-10 relative z-10">
        <Stepper />

        {/* Title Area */}
        <div className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-semibold mb-3 tracking-wide text-white drop-shadow-md">
            Setup Your AI Voice Agent
          </h1>
          <p className="text-purple-200/70 text-sm md:text-base max-w-2xl mx-auto">
            Get up and running in just four easy steps. Your AI will talk to
            your website visitors like magic!
          </p>
        </div>

        {/* Main Form Card */}
        <div className="max-w-4xl mx-auto relative group">
          {/* Outer glow for the card */}
          <div className="absolute -inset-1 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-[2rem] blur-xl opacity-50 group-hover:opacity-70 transition-opacity duration-500 -z-10"></div>

          <div
            className={`${GLASS_PANEL} p-8 md:p-10 shadow-[0_0_50px_-12px_rgba(147,51,234,0.25)]`}
          >
            <div className="mb-8 border-b border-white/5 pb-6">
              <h2 className="text-2xl font-medium mb-2 text-white">
                Step 1: Create Your Voice Agent
              </h2>
              <p className="text-purple-100/60 text-sm">
                Personalize your AI to match your business needs and brand.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-12">
              {/* Left Column: Form Fields */}
              <div className="space-y-7">
                {/* Agent Name */}
                <div>
                  <Label>Agent Name:</Label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#0B0A1F]/60 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-purple-500/70 focus:bg-[#0B0A1F]/80 transition-all shadow-inner"
                  />
                </div>

                {/* Use Case */}
                <div>
                  <Label>Use Case:</Label>
                  <div className="flex flex-wrap gap-3">
                    {[
                      "Sales",
                      "Customer Support",
                      "Website Greeter",
                      "Custom",
                    ].map((useCase) => (
                      <SelectButton
                        key={useCase}
                        active={activeUseCase === useCase}
                        onClick={() => setActiveUseCase(useCase)}
                      >
                        {useCase}
                      </SelectButton>
                    ))}
                  </div>
                </div>

                {/* Tone */}
                <div>
                  <Label>Tone:</Label>
                  <div className="flex flex-wrap gap-3">
                    {/* Visual match: In the image, these don't have a distinct active state background, just glass blocks */}
                    {["Friendly", "Professional", "Persuasive", "Funny"].map(
                      (tone) => (
                        <button
                          key={tone}
                          className="bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/10 px-6 py-2.5 rounded-lg text-sm transition-colors"
                        >
                          {tone}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                {/* Voice */}
                <div>
                  <Label>Voice:</Label>
                  <div className="flex flex-wrap gap-3">
                    <SelectButton
                      active={activeVoice === "Ava (Female)"}
                      onClick={() => setActiveVoice("Ava (Female)")}
                      icon={Volume2}
                    >
                      Ava (Female)
                    </SelectButton>

                    <SelectButton
                      active={activeVoice === "Milo (Male)"}
                      onClick={() => setActiveVoice("Milo (Male)")}
                      icon={User}
                    >
                      Milo (Male)
                    </SelectButton>

                    <SelectButton
                      active={activeVoice === "Custom Voice"}
                      onClick={() => setActiveVoice("Custom Voice")}
                      icon={Link2}
                    >
                      Custom Voice
                    </SelectButton>
                  </div>
                </div>
              </div>

              {/* Right Column: Avatar Preview */}
              <div className="flex flex-col items-center justify-center pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/5">
                <div className="flex justify-center -space-x-4 mb-6 relative">
                  {/* Female Avatar */}
                  <div className="relative z-10 w-24 h-24 rounded-full border-2 border-[#A855F7]/50 shadow-[0_0_20px_rgba(168,85,247,0.4)] overflow-hidden bg-[#2A145A]">
                    <img
                      src="https://i.pravatar.cc/150?img=5"
                      alt="Ava"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {/* Male Avatar */}
                  <div className="relative z-0 w-24 h-24 rounded-full border-2 border-white/10 opacity-70 overflow-hidden bg-[#1A103D]">
                    <img
                      src="https://i.pravatar.cc/150?img=11"
                      alt="Milo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <button className="flex items-center gap-2 bg-white/[0.05] border border-white/10 hover:bg-white/10 text-white px-6 py-2.5 rounded-xl text-sm transition-colors">
                  <Volume2 className="w-4 h-4 text-purple-300" />
                  Preview Voice
                </button>
              </div>
            </div>

            {/* Card Footer Actions */}
            <div className="mt-12 pt-6 flex items-center justify-between">
              <button className="bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/10 hover:text-white px-8 py-3 rounded-xl text-sm font-medium transition-all">
                Back
              </button>

              <button 
                onClick={handleCreate}
                className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(168,85,247,0.4)]"
              >
                Complete Setup <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Skip for now */}
          <div className="flex justify-end mt-4">
            <button className="text-purple-200/60 hover:text-white text-sm transition-colors">
              Skip for now
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
