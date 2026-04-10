import React, { useEffect, useRef, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Mic,
  Bell,
  ChevronDown,
  MessageSquare,
  Clock,
  Users,
  TrendingUp,
  Type,
  HelpCircle,
  MoreHorizontal,
} from "lucide-react";
import * as THREE from "three";

// --- MOCK DATA ---
const chartData = [
  { name: "Mar 31", conversations: 4000, minutes: 2400 },
  { name: "Apr 7", conversations: 4500, minutes: 3000 },
  { name: "Mar 17", conversations: 3800, minutes: 2800 },
  { name: "Apr 21", conversations: 5000, minutes: 3500 },
  { name: "Apr 27", conversations: 6000, minutes: 4200 },
  { name: "May 7", conversations: 11000, minutes: 7000 },
  { name: "May 13", conversations: 8000, minutes: 5500 },
  { name: "May 15", conversations: 9500, minutes: 6800 },
  { name: "May 27", conversations: 12000, minutes: 8500 },
];

const apiUsageData = [
  { name: "sk_demo_ab145d", value: 40, color: "#A855F7" },
  { name: "sk_live_c577x3", value: 34, color: "#60A5FA" },
  { name: "sk_prod_8836c...", value: 26, color: "#E879F9" },
];

const overallUsageData = [
  { name: "sk_prod", value: 44, color: "#4C1D95" }, // Darker purple
  { name: "sk_demo", value: 38, color: "#A855F7" }, // Purple
  { name: "sk_live", value: 18, color: "#3B82F6" }, // Blue
];

const agents = [
  {
    name: "Ava, Sales Agent",
    value: "52%",
    avatar: "https://i.pravatar.cc/150?img=47",
  },
  {
    name: "Milo, Customer Support",
    value: "34%",
    avatar: "https://i.pravatar.cc/150?img=11",
  },
  {
    name: "Ethan, Website Greeter",
    value: "14%",
    avatar: "https://i.pravatar.cc/150?img=33",
  },
];

const usageDetails = [
  {
    key: "sk_prod_8836c...",
    usage: "85 minutes",
    details: "Used Sales Agent\nDiscussed pricing details",
    active: true,
  },
  {
    key: "sk_live_c577x3",
    usage: "4,000 TTS Char",
    details: "Used Website Greeter\nAnswered shipping query.",
    active: true,
  },
  {
    key: "sk_demo_ab145d",
    usage: "60 minutes",
    details: "Used AI Demo Chris\nGot a basic product feature.",
    active: false,
  },
  {
    key: "sk_live_c577x3",
    usage: "95 minutes",
    details: "Sales Agent helped visitor\non Shopify store.",
    active: true,
  },
];

const mapDots = [
  [15, 25],
  [18, 22],
  [22, 20],
  [25, 18],
  [28, 16],
  [32, 18],
  [16, 30],
  [20, 28],
  [24, 26],
  [28, 25],
  [32, 24],
  [18, 35],
  [22, 33],
  [26, 32],
  [30, 31],
  [24, 40],
  [28, 38],
  [32, 37],
  [26, 46],
  [30, 44],
  [34, 43],
  [28, 52],
  [32, 50],
  [30, 58],
  [34, 56],
  [36, 62],
  [32, 68],
  [34, 74],
  [36, 80],
  [48, 24],
  [52, 22],
  [56, 20],
  [60, 22],
  [64, 24],
  [68, 22],
  [72, 20],
  [76, 18],
  [80, 16],
  [84, 18],
  [88, 20],
  [50, 30],
  [54, 28],
  [58, 26],
  [62, 28],
  [66, 30],
  [70, 28],
  [74, 26],
  [78, 24],
  [82, 26],
  [86, 28],
  [48, 38],
  [52, 36],
  [56, 34],
  [60, 36],
  [64, 38],
  [68, 36],
  [72, 34],
  [76, 32],
  [80, 34],
  [84, 36],
  [50, 46],
  [54, 44],
  [58, 42],
  [62, 44],
  [66, 46],
  [70, 44],
  [74, 42],
  [78, 40],
  [52, 54],
  [56, 52],
  [60, 54],
  [64, 56],
  [54, 62],
  [58, 60],
  [56, 70],
  [76, 58],
  [80, 56],
  [84, 54],
  [88, 56],
  [78, 66],
  [82, 64],
  [86, 62],
  [90, 64],
  [80, 74],
  [84, 72],
  [88, 70],
  [82, 82],
  [86, 80],
];

// --- STYLING CONSTANTS ---
const GLASS_PANEL =
  "bg-[#ffffff08] backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] relative overflow-hidden";
const TEXT_MUTED = "text-white/60";

// --- COMPONENTS ---

const ThreeBackground = () => {
  const mountRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    mountRef.current.appendChild(renderer.domElement);

    // Create Gradient Blobs
    const geometry = new THREE.SphereGeometry(2, 32, 32);

    // Materials with requested colors
    const mat1 = new THREE.MeshBasicMaterial({ color: 0x9333ea }); // Purple
    const mat2 = new THREE.MeshBasicMaterial({ color: 0xe879f9 }); // Pink
    const mat3 = new THREE.MeshBasicMaterial({ color: 0x60a5fa }); // Blue

    const sphere1 = new THREE.Mesh(geometry, mat1);
    const sphere2 = new THREE.Mesh(geometry, mat2);
    const sphere3 = new THREE.Mesh(geometry, mat3);

    sphere1.position.set(-3, 2, -5);
    sphere2.position.set(4, -2, -6);
    sphere3.position.set(0, -4, -4);

    scene.add(sphere1);
    scene.add(sphere2);
    scene.add(sphere3);

    camera.position.z = 5;

    // Animation Loop
    let time = 0;
    const animate = () => {
      requestAnimationFrame(animate);
      time += 0.005;

      // Gentle floating animation
      sphere1.position.x = -3 + Math.sin(time * 0.8) * 2;
      sphere1.position.y = 2 + Math.cos(time * 0.5) * 1.5;

      sphere2.position.x = 4 + Math.sin(time * 0.6) * 1.5;
      sphere2.position.y = -2 + Math.cos(time * 0.9) * 2;

      sphere3.position.x = Math.sin(time * 0.7) * 3;
      sphere3.position.y = Math.cos(time * 0.4) * 2;

      renderer.render(scene, camera);
    };

    animate();

    // Resize handler
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      mat1.dispose();
      mat2.dispose();
      mat3.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 pointer-events-none z-0"
      style={{ filter: "blur(120px)", opacity: 0.6 }}
    />
  );
};

const Header = () => (
  <header className="flex items-center justify-between py-5 px-8 relative z-10 border-b border-white/5">
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
        <Mic className="w-4 h-4 text-white" />
      </div>
      <span className="text-white font-semibold text-lg tracking-wide">
        Instantly make your website talk
      </span>
    </div>

    <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
      <a
        href="#"
        className={`${TEXT_MUTED} hover:text-white transition-colors`}
      >
        Dashboard
      </a>
      <a href="#" className="text-white border-b-2 border-purple-500 pb-1">
        Usage
      </a>
      <a
        href="#"
        className={`${TEXT_MUTED} hover:text-white transition-colors`}
      >
        Agents
      </a>
      <a
        href="#"
        className={`${TEXT_MUTED} hover:text-white transition-colors`}
      >
        Setup Wizard
      </a>
    </nav>

    <div className="flex items-center gap-6">
      <button className={`${TEXT_MUTED} hover:text-white transition-colors`}>
        <Bell className="w-5 h-5" />
      </button>
      <div className="flex items-center gap-2 cursor-pointer">
        <img
          src="https://i.pravatar.cc/150?img=68"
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

const StatCard = ({
  icon: Icon,
  title,
  value,
  colorClass,
  highlight = null,
}) => (
  <div
    className={`${GLASS_PANEL} p-5 flex flex-col justify-between group hover:bg-white/10 transition-colors`}
  >
    <div className="flex items-center gap-3 mb-4">
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center ${colorClass}`}
      >
        <Icon className="w-5 h-5 text-white" />
      </div>
      <span className="text-white/70 text-sm font-medium">{title}</span>
    </div>
    <div className="flex items-end justify-between">
      <span className="text-white text-3xl font-bold tracking-tight">
        {value}
      </span>
    </div>
    {/* Subtle glow effect behind card */}
    <div className="absolute -inset-4 bg-gradient-to-r from-purple-500/20 to-pink-500/20 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity -z-10" />
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[#1A103C]/90 backdrop-blur-md border border-purple-500/30 p-3 rounded-lg shadow-xl">
        <p className="text-white/60 text-xs mb-2">{label}</p>
        {payload.map((entry, index) => (
          <p
            key={index}
            className="text-sm font-semibold flex items-center gap-2"
            style={{ color: entry.color }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name === "conversations" ? "Conversations" : "Minutes Used"}:
            <span className="text-white ml-2">
              {entry.value.toLocaleString()}
            </span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Usage() {
  return (
    <div className="min-h-screen bg-[#0B0A1F] font-sans overflow-x-hidden selection:bg-purple-500/30 relative">
      <ThreeBackground />

      {/* Base Gradients (Fallback/Enhancement to ThreeJS) */}
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#2A145A] via-[#0B0A1F] to-[#0B0A1F] -z-10" />
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-[#1A103D] via-transparent to-transparent -z-10" />

      <Header />

      <main className="max-w-[1600px] mx-auto p-6 md:p-8 relative z-10 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-white text-3xl font-bold mb-2">
              Usage & Analytics
            </h1>
            <p className={TEXT_MUTED}>
              Track how your AI voice agent is performing and its impact on user
              engagement.
            </p>
          </div>
          <button className="flex items-center gap-2 bg-[#ffffff0a] border border-white/10 text-white/80 px-4 py-2 rounded-lg hover:bg-white/10 transition-colors text-sm">
            Last 30 Days <ChevronDown className="w-4 h-4 ml-1" />
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard
            icon={MessageSquare}
            title="Conversations"
            value="8,240"
            colorClass="bg-gradient-to-br from-purple-500 to-indigo-500 shadow-[0_0_20px_rgba(168,85,247,0.4)]"
          />
          <StatCard
            icon={Clock}
            title="Minutes Used"
            value="42,560"
            colorClass="bg-gradient-to-br from-indigo-500 to-purple-600 bg-opacity-50 border border-white/5"
          />
          <StatCard
            icon={Users}
            title="Visitor Interactions"
            value="37,200"
            colorClass="bg-gradient-to-br from-fuchsia-500 to-pink-500 bg-opacity-50 border border-white/5"
          />
          <StatCard
            icon={TrendingUp}
            title="Estimated Conversions"
            value="+16%"
            colorClass="bg-gradient-to-br from-emerald-400 to-teal-500 shadow-[0_0_20px_rgba(52,211,153,0.3)]"
          />
          <StatCard
            icon={Type}
            title="TTS Characters Used"
            value="2,412,000"
            colorClass="bg-gradient-to-br from-pink-500 to-rose-500 bg-opacity-50 border border-white/5"
          />
        </div>

        {/* Main Grid Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN (approx 70%) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* Main Chart */}
            <div
              className={`${GLASS_PANEL} p-6 flex-grow flex flex-col min-h-[400px]`}
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-white text-lg font-semibold mb-1">
                    Detailed Usage Analytics
                  </h2>
                  <p className="text-white/50 text-xs">
                    Track how your AI voice agent performing - and its impact on
                    user engagement.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button className="flex items-center gap-1 bg-white/5 border border-white/10 text-white/70 px-3 py-1.5 rounded-md text-xs hover:bg-white/10">
                    Last 30 Days <ChevronDown className="w-3 h-3" />
                  </button>
                  <div className="flex bg-white/5 border border-white/10 rounded-md overflow-hidden">
                    <button className="px-2 py-1.5 hover:bg-white/10 text-white/70">
                      <ChevronDown className="w-3 h-3 rotate-90" />
                    </button>
                    <button className="px-2 py-1.5 hover:bg-white/10 border-l border-white/10 text-white/70">
                      <ChevronDown className="w-3 h-3 -rotate-90" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-grow w-full relative h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 20, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <filter
                        id="glow"
                        x="-20%"
                        y="-20%"
                        width="140%"
                        height="140%"
                      >
                        <feGaussianBlur stdDeviation="4" result="blur" />
                        <feComposite
                          in="SourceGraphic"
                          in2="blur"
                          operator="over"
                        />
                      </filter>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(255,255,255,0.05)"
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
                      dy={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
                      tickFormatter={(val) =>
                        val >= 1000 ? `${val / 1000}K` : val
                      }
                    />
                    <RechartsTooltip
                      content={<CustomTooltip />}
                      cursor={{
                        stroke: "rgba(255,255,255,0.1)",
                        strokeWidth: 1,
                        strokeDasharray: "3 3",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="minutes"
                      stroke="#60A5FA"
                      strokeWidth={2}
                      dot={{ r: 3, fill: "#60A5FA", strokeWidth: 0 }}
                      activeDot={{
                        r: 6,
                        fill: "#60A5FA",
                        stroke: "#fff",
                        strokeWidth: 2,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="conversations"
                      stroke="#E879F9"
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#E879F9", strokeWidth: 0 }}
                      activeDot={{
                        r: 8,
                        fill: "#E879F9",
                        stroke: "#fff",
                        strokeWidth: 2,
                      }}
                      filter="url(#glow)"
                    />
                  </LineChart>
                </ResponsiveContainer>

                {/* Fake floating tooltip on chart as per image */}
                <div className="absolute top-[30%] left-[45%] bg-gradient-to-r from-purple-500 to-indigo-500 text-white text-sm font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none shadow-purple-500/50">
                  11,000
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-indigo-500 rotate-45"></div>
                </div>
              </div>

              {/* Chart Legend Footer */}
              <div className="mt-6 pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex gap-4">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-[#E879F9]"></div>
                    <span className="text-white/70">Conversations</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-[#60A5FA]"></div>
                    <span className="text-white/70">Minutes Used</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                    <span className="text-white/70">Estimated Conversions</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-rose-400"></div>
                    <span className="text-white/70">TTS Characters Used</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <button className="flex items-center gap-1 text-white/50 hover:text-white transition-colors">
                    <span className="text-lg leading-none">+</span> Last 30 Days
                  </button>
                  <button className="bg-purple-600/20 hover:bg-purple-600/40 text-purple-200 border border-purple-500/30 px-4 py-1.5 rounded-md transition-colors font-medium">
                    View Report
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Combined Card */}
            <div className={`${GLASS_PANEL} flex flex-col lg:flex-row`}>
              {/* Usage Breakdown Table */}
              <div className="p-5 flex-grow border-b lg:border-b-0 lg:border-r border-white/5 flex flex-col lg:w-[60%]">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-white font-medium">Usage Breakdown</h3>
                  <MoreHorizontal className="w-4 h-4 text-white/40" />
                </div>

                <div className="flex gap-4 mb-4 items-center">
                  <div className="w-24 h-24 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={overallUsageData}
                          innerRadius={25}
                          outerRadius={40}
                          paddingAngle={2}
                          dataKey="value"
                          stroke="none"
                        >
                          {overallUsageData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-white text-xs font-bold">56%</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 text-xs">
                    {overallUsageData.map((item, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 w-32">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: item.color }}
                          ></div>
                          <span className="text-white/60 truncate">
                            {
                              [
                                "sk_demo_ab145d",
                                "sk_live_c577x3",
                                "sk_prod_8836c...",
                              ][i]
                            }
                          </span>
                        </div>
                        <span className="text-white font-medium">
                          {item.value}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex-grow overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-white/40 border-b border-white/5">
                      <tr>
                        <th className="pb-2 font-normal">API Key</th>
                        <th className="pb-2 font-normal">Usage</th>
                        <th className="pb-2 font-normal">Details</th>
                      </tr>
                    </thead>
                    <tbody className="text-white/70">
                      {usageDetails.map((row, i) => (
                        <tr
                          key={i}
                          className="border-b border-white/5 last:border-0"
                        >
                          <td className="py-3 flex items-center gap-2">
                            <div
                              className={`w-2 h-2 rounded-sm ${row.active ? "bg-purple-500" : "bg-white/20"}`}
                            ></div>
                            {row.key}
                          </td>
                          <td className="py-3">{row.usage}</td>
                          <td className="py-3 text-white/50 leading-tight whitespace-pre-line">
                            {row.details}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Top Visitor Regions */}
              <div className="p-5 flex flex-col lg:w-[40%]">
                <h3 className="text-white font-medium mb-4">
                  Top Visitor Regions
                </h3>

                {/* Dotted World Map Area */}
                <div className="w-full h-32 relative mb-6">
                  {mapDots.map((dot, i) => (
                    <div
                      key={i}
                      className="absolute w-1 h-1 bg-white/20 rounded-full"
                      style={{ left: `${dot[0]}%`, top: `${dot[1]}%` }}
                    ></div>
                  ))}
                  {/* Highlighted regions */}
                  <div
                    className="absolute w-2 h-2 bg-purple-500 rounded-full shadow-[0_0_10px_#A855F7]"
                    style={{ left: "22%", top: "35%" }}
                  ></div>{" "}
                  {/* US */}
                  <div
                    className="absolute w-2 h-2 bg-pink-500 rounded-full shadow-[0_0_10px_#E879F9]"
                    style={{ left: "24%", top: "22%" }}
                  ></div>{" "}
                  {/* Canada */}
                  <div
                    className="absolute w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_10px_#60A5FA]"
                    style={{ left: "46%", top: "24%" }}
                  ></div>{" "}
                  {/* UK */}
                </div>

                <div className="grid grid-cols-2 gap-y-4 text-sm mt-auto">
                  <div className="flex items-center justify-between pr-4">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-purple-400"></div>
                      <span className="text-white/70">US</span>
                    </div>
                    <span className="text-white font-medium">55%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-pink-400"></div>
                      <span className="text-white/70">Canada</span>
                    </div>
                    <span className="text-white font-medium">21%</span>
                  </div>
                  <div className="flex items-center justify-between pr-4">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-indigo-400"></div>
                      <span className="text-white/70">UK</span>
                    </div>
                    <span className="text-white font-medium">15%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-white/20"></div>
                      <span className="text-white/70">Other</span>
                    </div>
                    <span className="text-white font-medium">9%</span>
                  </div>
                </div>

                {/* Tiny bar chart at bottom */}
                <div className="mt-6 flex items-end justify-between h-8 border-t border-white/5 pt-4">
                  <div className="flex items-end gap-1 h-full">
                    {[3, 5, 2, 8, 4, 6, 7, 3, 5].map((h, i) => (
                      <div
                        key={i}
                        className="w-1.5 bg-white/20 rounded-t-sm"
                        style={{ height: `${h * 10}%` }}
                      ></div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-white/40">
                    <span>Last 30 Days</span>
                    <div className="flex gap-1">
                      <span className="w-3 h-3 flex justify-center items-center rounded bg-white/5 hover:bg-white/10 cursor-pointer">
                        K
                      </span>
                      <span className="w-3 h-3 flex justify-center items-center rounded bg-white/5 hover:bg-white/10 cursor-pointer">
                        ≡
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (approx 30%) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* API Key Usage Donut */}
            <div className={`${GLASS_PANEL} p-6 flex flex-col`}>
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-white font-medium">Usage Breakdown</h3>
                <MoreHorizontal className="w-4 h-4 text-white/40" />
              </div>

              <div className="bg-white/5 border border-white/5 rounded-xl p-4 mb-4">
                <h4 className="text-white/70 text-sm mb-4">API Key Usage</h4>
                <div className="h-48 relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={apiUsageData}
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                        cornerRadius={4}
                      >
                        {apiUsageData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Custom Labels to match image layout roughly */}
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-[20%] right-[10%] text-right">
                      <span className="block text-white font-bold text-lg leading-none">
                        40%
                      </span>
                      <span className="text-[10px] text-white/50">sk_demo</span>
                    </div>
                    <div className="absolute bottom-[20%] right-[10%] text-right">
                      <span className="block text-white font-bold text-lg leading-none">
                        34%
                      </span>
                      <span className="text-[10px] text-white/50">sk_prod</span>
                    </div>
                    <div className="absolute bottom-[20%] left-[10%]">
                      <span className="block text-white font-bold text-lg leading-none">
                        26%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Voice Agent Performance List */}
              <div>
                <h4 className="text-white/70 text-sm mb-4">
                  Voice Agent Performance
                </h4>
                <div className="space-y-4">
                  {agents.map((agent, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img
                          src={agent.avatar}
                          alt={agent.name}
                          className="w-8 h-8 rounded-full border border-white/20"
                        />
                        <span className="text-white/80 text-sm">
                          {agent.name}
                        </span>
                      </div>
                      <span className="text-white font-semibold">
                        {agent.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent Usage Events Promo Card */}
            <div
              className={`${GLASS_PANEL} p-6 mt-auto bg-gradient-to-br from-[#2A145A] to-[#1A103D]`}
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-white text-lg font-semibold">
                  Recent Usage Events
                </h3>
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                  <HelpCircle className="w-4 h-4 text-white/70" />
                </div>
              </div>
              <p className="text-white/60 text-sm mb-6 leading-relaxed">
                Setup agent and check out your usage records here. See your
                resources and pricing details.
              </p>
              <button className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600/80 to-indigo-600/80 hover:from-purple-500 hover:to-indigo-500 text-white font-medium transition-all shadow-[0_0_20px_rgba(147,51,234,0.3)] flex items-center justify-center gap-2">
                View More <span className="text-xl leading-none">›</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
