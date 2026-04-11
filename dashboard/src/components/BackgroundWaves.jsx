// --- CUSTOM SVG BACKGROUND ---
export const BackgroundWaves = () => (
  <div className="fixed inset-0 pointer-events-none z-[10] bg-[#130B2E] overflow-hidden">
    {/* Ambient Glows */}
    <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-purple-700/30 blur-[150px] rounded-full mix-blend-screen" />
    <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-pink-700/20 blur-[150px] rounded-full mix-blend-screen" />

    {/* Abstract Waves */}
    <svg
      className="absolute w-full h-full opacity-40"
      preserveAspectRatio="none"
      viewBox="0 0 1440 800"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M0 400C200 450 400 350 720 400C1040 450 1240 350 1440 400V800H0V400Z"
        fill="url(#paint0_linear)"
      />
      <path
        d="M0 500C240 560 480 440 720 500C960 560 1200 440 1440 500V800H0V500Z"
        fill="url(#paint1_linear)"
      />
      <path
        d="M0 600C300 680 600 520 900 600C1200 680 1320 560 1440 600V800H0V600Z"
        fill="url(#paint2_linear)"
      />
      <defs>
        <linearGradient
          id="paint0_linear"
          x1="720"
          y1="400"
          x2="720"
          y2="800"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#A855F7" stopOpacity="0.15" />
          <stop offset="1" stopColor="#3B1F6B" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient
          id="paint1_linear"
          x1="720"
          y1="500"
          x2="720"
          y2="800"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#E879F9" stopOpacity="0.1" />
          <stop offset="1" stopColor="#1A103D" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient
          id="paint2_linear"
          x1="720"
          y1="600"
          x2="720"
          y2="800"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#9333EA" stopOpacity="0.2" />
          <stop offset="1" stopColor="#0B0A1F" stopOpacity="0.8" />
        </linearGradient>
      </defs>
    </svg>
  </div>
);
