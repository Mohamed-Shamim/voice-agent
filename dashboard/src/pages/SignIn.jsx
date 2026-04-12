import React, { useState, useContext } from "react";
import { Eye, EyeOff, Mail, Lock, ArrowRight, Code, Globe } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import AppContext from "../context/AppContext";
import { BackgroundWaves } from "../components/BackgroundWaves";

const SignIn = () => {
  const navigate = useNavigate();
  const { notify, login } = useContext(AppContext);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const success = await login(formData.email, formData.password);
    setIsLoading(false);

    if (success) {
      navigate("/dashboard");
    }
  };

  const handleOAuthLogin = (provider) => {
    notify(`Redirecting to ${provider} login...`);

    // Simulate social login success for now
    setTimeout(() => {
      login(
        {
          id: "user_oauth",
          name: `${provider} User`,
          email: `user@${provider}.com`,
          image: "https://i.pravatar.cc/150?u=oauth",
        },
        "oauth_token_xyz",
      );
      navigate("/dashboard");
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center p-4 relative overflow-hidden">
      <BackgroundWaves />
      {/* Background Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full"></div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo/Title */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl mb-4 shadow-2xl shadow-blue-500/20 ring-1 ring-white/20">
            <span className="text-white font-bold text-2xl tracking-tighter">
              VA
            </span>
          </div>
          <h1 className="text-4xl font-extrabold text-[#f8fafc] mb-2 tracking-tight">
            Welcome Back
          </h1>
          <p className="text-[#94a3b8] font-medium">
            Manage your voice agents with ease
          </p>
        </div>

        {/* Sign In Card */}
        <div className="bg-[#1e293b]/40 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl p-8 relative overflow-hidden">
          {/* Subtle top light effect */}
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email Field */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-[#f8fafc] ml-1">
                Email Address
              </label>
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#94a3b8] w-5 h-5 group-focus-within:text-blue-500 transition-colors" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full bg-[#0f172a]/50 border border-white/5 rounded-xl px-12 py-3.5 text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-300"
                  placeholder="name@company.com"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <div className="flex justify-between items-center ml-1">
                <label className="text-sm font-semibold text-[#f8fafc]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  title="Forgot Password"
                  className="text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors uppercase tracking-wider"
                >
                  Forgot?
                </Link>
              </div>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#94a3b8] w-5 h-5 group-focus-within:text-blue-500 transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full bg-[#0f172a]/50 border border-white/5 rounded-xl px-12 py-3.5 text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-300"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-[#94a3b8] hover:text-[#f8fafc] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <label className="flex items-center cursor-pointer group w-fit">
              <div className="relative">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleChange}
                  className="sr-only"
                />
                <div
                  className={`w-5 h-5 border-2 rounded transition-all duration-200 flex items-center justify-center ${formData.rememberMe ? "bg-blue-600 border-blue-600" : "border-white/10 bg-[#0f172a]/50"}`}
                >
                  {formData.rememberMe && (
                    <svg
                      className="w-3.5 h-3.5 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="4"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </div>
              </div>
              <span className="ml-3 text-sm font-medium text-[#94a3b8] group-hover:text-[#f8fafc] transition-colors">
                Keep me signed in
              </span>
            </label>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 group disabled:opacity-70 disabled:hover:scale-100"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  Sign In to Dashboard
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center my-8">
            <div className="flex-1 border-t border-white/5"></div>
            <span className="px-4 text-[#64748b] text-xs font-bold uppercase tracking-widest">
              or continue with
            </span>
            <div className="flex-1 border-t border-white/5"></div>
          </div>

          {/* Social Logins */}
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => handleOAuthLogin("google")}
              className="flex items-center justify-center gap-3 bg-[#0f172a]/50 border border-white/5 hover:bg-[#1e293b] hover:border-white/10 text-[#f8fafc] font-bold py-3 px-4 rounded-xl transition-all duration-300"
            >
              <Globe className="w-5 h-5 text-blue-400" />
              <span className="text-sm">Google</span>
            </button>
            <button
              onClick={() => handleOAuthLogin("github")}
              className="flex items-center justify-center gap-3 bg-[#0f172a]/50 border border-white/5 hover:bg-[#1e293b] hover:border-white/10 text-[#f8fafc] font-bold py-3 px-4 rounded-xl transition-all duration-300"
            >
              <Code className="w-5 h-5" />
              <span className="text-sm">GitHub</span>
            </button>
          </div>

          {/* Sign Up Link */}
          <p className="text-center mt-8 text-[#94a3b8] font-medium">
            New to Voice Agent?{" "}
            <Link
              to="/signup"
              title="Create Account"
              className="font-bold text-blue-400 hover:text-blue-300 transition-colors inline-flex items-center gap-1 group"
            >
              Create account
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignIn;
