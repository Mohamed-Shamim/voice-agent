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

const Stepper = ({ currentStep }) => {
  const steps = [
    { num: 1, label: "Create Agent", active: currentStep >= 1 },
    { num: 2, label: "Connect Website", active: currentStep >= 2 },
    { num: 3, label: "Install Script", active: currentStep >= 3 },
    { num: 4, label: "Talk To AI", active: currentStep >= 4 },
  ];

  return (
    <div className="flex items-center justify-center max-w-3xl mx-auto mb-12 relative z-10 transition-all">
      {steps.map((step, idx) => (
        <React.Fragment key={step.num}>
          <div className="flex flex-col items-center relative group">
            <div
              className={`flex items-center gap-2.5 px-2 py-1 transition-all duration-500 ${
                step.active ? "opacity-100" : "opacity-50"
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold pb-[0.5px] transition-all duration-500
                ${
                  step.active
                    ? "bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.6)]"
                    : "bg-white/5 border border-white/20 text-white"
                }`}
              >
                {step.num}
              </div>
              <span
                className={`text-sm tracking-wide ${
                  step.active ? "text-white font-medium drop-shadow-sm" : "text-white"
                }`}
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
            <div className="w-16 h-[1.5px] mx-2 relative overflow-hidden bg-white/10 rounded-full">
               <div className={`absolute left-0 top-0 bottom-0 bg-purple-500 transition-all duration-700 ease-out ${currentStep > step.num ? 'w-full' : 'w-0'}`} />
            </div>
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
  const { addAgent, setCurrentPage, notify } = useContext(AppContext);

  const [currentStep, setCurrentStep] = useState(1);
  const [createdAgent, setCreatedAgent] = useState(null);

  // Step 1 State
  const [name, setName] = useState("My Sales Assistant");
  const [activeUseCase, setActiveUseCase] = useState("Sales");
  const [instructions, setInstructions] = useState(
    "You are a helpful sales assistant...",
  );
  const [activeVoice, setActiveVoice] = useState("Ava (Female)");
  const [activeTone, setActiveTone] = useState("Professional");

  // Step 2 State
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [isScanning, setIsScanning] = useState(false);

  const handleCreate = async () => {
    const agentData = {
      name,
      role: activeUseCase,
      voice: activeVoice,
      tone: activeTone,
      instructions: instructions,
    };

    const agent = await addAgent(agentData);
    if (agent) {
      setCreatedAgent(agent);
      setCurrentStep(2); // Move to Step 2
    }
  };

  const handleScanWebsite = () => {
    if (!websiteUrl) {
      notify("Please enter a website URL", "error");
      return;
    }
    setIsScanning(true);
    // Fake scan for effect
    setTimeout(() => {
      setIsScanning(false);
      notify("Website connected successfully!", "success");
      setCurrentStep(3); // Move to Step 3
    }, 1500);
  };

  const handleCopyCode = () => {
    const snippet = `<script src="https://api.myaivoice.com/widget.js" data-agent-id="${createdAgent?.id || 'demo-id'}"></script>`;
    navigator.clipboard.writeText(snippet);
    notify("Copied to clipboard!", "success");
  };

  return (
    <div className="min-h-screen font-sans overflow-x-hidden selection:bg-purple-500/30 text-white">
      <BackgroundWaves />

      <main className="max-w-6xl mx-auto px-6 py-10 relative z-10 transition-all duration-500">
        <Stepper currentStep={currentStep} />

        {/* Title Area */}
        <div className="text-center mb-10 transition-all duration-500">
          <h1 className="text-3xl md:text-4xl font-semibold mb-3 tracking-wide text-white drop-shadow-md">
            Setup Your AI Voice Agent
          </h1>
          <p className="text-purple-200/70 text-sm md:text-base max-w-2xl mx-auto">
            Get up and running in just four easy steps. Your AI will talk to
            your website visitors like magic!
          </p>
        </div>

        {/* Main Card Container */}
        <div className="max-w-5xl mx-auto relative group">
          {/* Outer glow for the card */}
          <div className="absolute -inset-1 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-[2rem] blur-xl opacity-50 transition-opacity duration-500 -z-10"></div>

          <div
            className={`${GLASS_PANEL} p-8 md:p-10 shadow-[0_0_50px_-12px_rgba(147,51,234,0.25)] transition-all duration-500`}
          >
            {/* STEP 1: CREATE AGENT */}
            {currentStep === 1 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="mb-8 border-b border-white/5 pb-6">
                  <h2 className="text-2xl font-medium mb-2 text-white">
                    Step 1: Create Your Voice Agent
                  </h2>
                  <p className="text-purple-100/60 text-sm">
                    Personalize your AI to match your business needs and brand.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-12">
                  <div className="space-y-7">
                    <div>
                      <Label>Agent Name:</Label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[#0B0A1F]/60 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-purple-500/70 focus:bg-[#0B0A1F]/80 transition-all shadow-inner"
                      />
                    </div>
                    <div>
                      <Label>Use Case:</Label>
                      <div className="flex flex-wrap gap-3">
                        {["Sales", "Customer Support", "Website Greeter", "Custom"].map(
                          (useCase) => (
                            <SelectButton
                              key={useCase}
                              active={activeUseCase === useCase}
                              onClick={() => setActiveUseCase(useCase)}
                            >
                              {useCase}
                            </SelectButton>
                          )
                        )}
                      </div>
                    </div>
                    <div>
                      <Label>Tone:</Label>
                      <div className="flex flex-wrap gap-3">
                        {["Friendly", "Professional", "Persuasive", "Funny"].map(
                          (tone) => (
                            <SelectButton
                              key={tone}
                              active={activeTone === tone}
                              onClick={() => setActiveTone(tone)}
                            >
                              {tone}
                            </SelectButton>
                          )
                        )}
                      </div>
                    </div>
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

                  <div className="flex flex-col items-center justify-center pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/5">
                    <div className="flex justify-center -space-x-4 mb-6 relative">
                      <div className="relative z-10 w-24 h-24 rounded-full border-2 border-[#A855F7]/50 shadow-[0_0_20px_rgba(168,85,247,0.4)] overflow-hidden bg-[#2A145A]">
                        <img
                          src="https://i.pravatar.cc/150?img=5"
                          alt="Ava"
                          className="w-full h-full object-cover"
                        />
                      </div>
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

                <div className="mt-12 pt-6 flex items-center justify-between">
                  <button onClick={() => setCurrentPage('dashboard')} className="bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/10 hover:text-white px-8 py-3 rounded-xl text-sm font-medium transition-all">
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  >
                    Complete Setup <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: CONNECT WEBSITE */}
            {currentStep === 2 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl mx-auto text-center py-8">
                <div className="w-16 h-16 rounded-full bg-purple-500/20 flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(168,85,247,0.3)] border border-purple-500/30">
                  <Link2 className="w-8 h-8 text-purple-300" />
                </div>
                <h2 className="text-3xl font-medium mb-4 text-white">
                  Connect Your Website
                </h2>
                <p className="text-purple-100/60 text-base mb-10 max-w-lg mx-auto">
                  We'll automatically scan your site to learn about your products and business so your AI is instantly trained.
                </p>

                <div className="relative max-w-md mx-auto">
                  <input
                    type="url"
                    placeholder="https://yourwebsite.com"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    disabled={isScanning}
                    className="w-full bg-[#0B0A1F]/60 border border-purple-500/30 rounded-xl pl-4 pr-32 py-4 text-white text-md outline-none focus:border-purple-400 focus:bg-[#0B0A1F]/80 transition-all shadow-[inset_0_2px_10px_rgba(0,0,0,0.2)]"
                  />
                  <button
                    onClick={handleScanWebsite}
                    disabled={isScanning || !websiteUrl}
                    className="absolute right-2 top-2 bottom-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white px-6 rounded-lg text-sm font-medium transition-all"
                  >
                    {isScanning ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Scanning
                      </div>
                    ) : (
                      "Scan Website"
                    )}
                  </button>
                </div>

                <div className="mt-16 flex justify-center">
                  <button
                    onClick={() => setCurrentStep(3)}
                    className="text-purple-200/60 hover:text-white text-sm transition-colors decoration-white/30 hover:underline underline-offset-4"
                  >
                    Skip this step
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: INSTALL SCRIPT */}
            {currentStep === 3 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-3xl mx-auto py-4">
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-medium mb-4 text-white">
                    Install The Script
                  </h2>
                  <p className="text-purple-100/60 text-base max-w-lg mx-auto">
                    Copy and paste this snippet right before the closing <code>&lt;/body&gt;</code> tag of your website.
                  </p>
                </div>

                <div className="relative group/code">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-500/30 to-indigo-500/30 rounded-xl blur opacity-70 group-hover/code:opacity-100 transition duration-500"></div>
                  <div className="relative bg-[#0B0A1F] border border-purple-500/20 rounded-xl p-6 shadow-2xl overflow-hidden font-mono text-sm">
                    <pre className="text-purple-200/80 overflow-x-auto whitespace-pre-wrap break-all">
                      <span className="text-pink-400">&lt;script</span> <span className="text-purple-300">src=</span><span className="text-green-300">"https://api.myaivoice.com/widget.js"</span> <span className="text-purple-300">data-agent-id=</span><span className="text-green-300">"{createdAgent?.id || 'demo-agent-123'}"</span><span className="text-pink-400">&gt;&lt;/script&gt;</span>
                    </pre>
                    <button 
                      onClick={handleCopyCode}
                      className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 border border-white/20 text-white px-4 py-2 rounded-md text-xs font-sans font-medium transition-all"
                    >
                      Copy Snippet
                    </button>
                  </div>
                </div>

                <div className="mt-12 flex items-center justify-between border-t border-white/5 pt-8">
                  <button onClick={() => setCurrentStep(2)} className="bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/10 hover:text-white px-8 py-3 rounded-xl text-sm font-medium transition-all">
                    Back
                  </button>
                  <button
                    onClick={() => setCurrentStep(4)}
                    className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  >
                    I've Installed It <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: TALK TO AI */}
            {currentStep === 4 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 text-center py-12 flex flex-col items-center">
                <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-600 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(52,211,153,0.5)] mb-8 animate-pulse">
                  <Play className="w-8 h-8 text-white ml-1" />
                </div>
                <h2 className="text-4xl font-semibold mb-4 text-white drop-shadow-md">
                  You're All Set! 🎉
                </h2>
                <p className="text-purple-100/70 text-lg mb-10 max-w-xl mx-auto leading-relaxed">
                  Your AI Voice Agent "{createdAgent?.name || name}" is activated and ready to assist your visitors 24/7.
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={() => setCurrentPage("demo")}
                    className="bg-white/[0.05] border border-white/10 hover:bg-white/10 text-white px-8 py-3.5 rounded-xl text-sm font-medium transition-all shadow-sm flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" /> Try Live Demo
                  </button>
                  <button
                    onClick={() => setCurrentPage("dashboard")}
                    className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white px-8 py-3.5 rounded-xl text-sm font-medium transition-all shadow-[0_0_20px_rgba(147,51,234,0.4)]"
                  >
                    Go to Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
