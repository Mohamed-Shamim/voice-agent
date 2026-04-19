// --- ANIMATED SVG BACKGROUND ---
export const AnimatedBackground = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
    {/* Base Space Gradient (Dark to Purple) */}
    <div className="absolute inset-0 bg-gradient-to-b from-[#0b081a] via-[#140b2e] to-[#250d4d]" />

    <svg
      className="absolute inset-0 w-full h-full"
      preserveAspectRatio="none"
      viewBox="0 0 300 850"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* --- Starfield --- */}
      {/* Top section stars */}
      <circle
        cx="40"
        cy="80"
        r="1"
        fill="white"
        opacity="0.6"
        className="animate-pulse"
      />
      <circle cx="150" cy="120" r="1.5" fill="white" opacity="0.8" />
      <circle cx="260" cy="60" r="1" fill="white" opacity="0.4" />
      <circle cx="90" cy="200" r="1" fill="white" opacity="0.5" />
      <circle
        cx="220"
        cy="250"
        r="1.5"
        fill="white"
        opacity="0.7"
        className="animate-pulse"
      />
      <circle cx="50" cy="350" r="1" fill="white" opacity="0.3" />
      <circle cx="280" cy="380" r="1" fill="white" opacity="0.6" />
      {/* Mid section stars */}
      <circle cx="120" cy="450" r="1" fill="white" opacity="0.4" />
      <circle
        cx="240"
        cy="480"
        r="1.5"
        fill="white"
        opacity="0.8"
        className="animate-pulse"
      />
      <circle cx="60" cy="550" r="1" fill="white" opacity="0.5" />
      {/* Bottom section stars */}
      <circle cx="200" cy="650" r="1" fill="white" opacity="0.6" />
      <circle
        cx="80"
        cy="720"
        r="1.5"
        fill="white"
        opacity="0.9"
        className="animate-pulse"
      />
      <circle cx="250" cy="780" r="1" fill="white" opacity="0.4" />

      {/* --- Nebula Waves (Matching the reference image) --- */}
      <defs>
        <linearGradient id="waveBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4c1d95" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#2e1065" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="waveMid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9333ea" stopOpacity="0.5" />
          <stop offset="50%" stopColor="#c084fc" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#7e22ce" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="waveFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d946ef" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#6b21a8" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="waveAccent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f0abfc" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#d946ef" stopOpacity="0.1" />
        </linearGradient>
      </defs>

      {/* Back Wave (Highest up, faintest) */}
      <path
        d="M0,450 C100,520 200,420 300,500 L300,850 L0,850 Z"
        fill="url(#waveBack)"
        className="wave-anim-1"
      />

      {/* Middle Wave */}
      <path
        d="M-50,550 C80,480 180,620 350,550 L350,850 L-50,850 Z"
        fill="url(#waveMid)"
        className="wave-anim-2"
      />

      {/* Accent Glowing Line */}
      <path
        d="M-50,550 C80,480 180,620 350,550"
        stroke="url(#waveAccent)"
        strokeWidth="3"
        fill="none"
        className="wave-anim-2"
        style={{ filter: "blur(2px)" }}
      />

      {/* Front Wave (Brightest, lowest) */}
      <path
        d="M0,680 C120,600 200,750 300,650 L300,850 L0,850 Z"
        fill="url(#waveFront)"
        className="wave-anim-3"
      />
    </svg>

    <style>{`
      .wave-anim-1 {
        animation: float1 15s ease-in-out infinite alternate;
        transform-origin: bottom center;
      }
      .wave-anim-2 {
        animation: float2 18s ease-in-out infinite alternate;
        transform-origin: bottom center;
      }
      .wave-anim-3 {
        animation: float3 20s ease-in-out infinite alternate;
        transform-origin: bottom center;
      }

      @keyframes float1 {
        0% { transform: scaleY(1) translateY(0px); }
        100% { transform: scaleY(1.05) translateY(-15px); }
      }
      @keyframes float2 {
        0% { transform: scaleY(1) translateY(0px) translateX(0px); }
        100% { transform: scaleY(1.02) translateY(-10px) translateX(-10px); }
      }
      @keyframes float3 {
        0% { transform: scaleY(1) translateY(0px); }
        100% { transform: scaleY(1.08) translateY(-20px); }
      }
    `}</style>
  </div>
);
