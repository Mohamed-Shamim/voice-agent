import React, { useState, useContext } from "react";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  Code,
  Globe,
} from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import AppContext from "../context/AppContext";
import { BackgroundWaves } from "../components/BackgroundWaves";

const SignUp = () => {
  const navigate = useNavigate();
  const { notify, signup } = useContext(AppContext);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    agreeToTerms: false,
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
    if (!formData.agreeToTerms) {
      notify("Please agree to the Terms and Conditions", "error");
      return;
    }
    setIsLoading(true);

    const success = await signup(
      formData.email,
      formData.password,
      formData.name,
    );
    setIsLoading(false);

    if (success) {
      navigate("/verify-email");
    }
  };

  const handleOAuthLogin = (provider) => {
    notify(`Redirecting to ${provider} sign up...`);

    // Simulate social login success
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
      <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full"></div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo/Title */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl mb-4 shadow-2xl shadow-blue-500/20 ring-1 ring-white/20">
            <ShieldCheck className="text-white w-8 h-8" />
          </div>
          <h1 className="text-4xl font-extrabold text-[#f8fafc] mb-2 tracking-tight">
            Create Account
          </h1>
          <p className="text-[#94a3b8] font-medium">
            Join our premium voice AI platform
          </p>
        </div>

        {/* Sign Up Card */}
        <div className="bg-[#1e293b]/40 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl p-8 relative overflow-hidden">
          {/* Subtle top light effect */}
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Name Field */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-[#f8fafc] ml-1">
                Full Name
              </label>
              <div className="relative group">
                <User className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#94a3b8] w-5 h-5 group-focus-within:text-blue-500 transition-colors" />
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full bg-[#0f172a]/50 border border-white/5 rounded-xl px-12 py-3.5 text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-300"
                  placeholder="John Doe"
                  required
                />
              </div>
            </div>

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
              <label className="text-sm font-semibold text-[#f8fafc] ml-1">
                Password
              </label>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#94a3b8] w-5 h-5 group-focus-within:text-blue-500 transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full bg-[#0f172a]/50 border border-white/5 rounded-xl px-12 py-3.5 text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-300"
                  placeholder="Choose a strong password"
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
              <p className="text-[10px] text-[#64748b] ml-1">
                Must be at least 8 characters with at least one number.
              </p>
            </div>

            {/* Terms Link */}
            <label className="flex items-center cursor-pointer group w-fit">
              <div className="relative">
                <input
                  type="checkbox"
                  name="agreeToTerms"
                  checked={formData.agreeToTerms}
                  onChange={handleChange}
                  className="sr-only"
                />
                <div
                  className={`w-5 h-5 border-2 rounded transition-all duration-200 flex items-center justify-center ${formData.agreeToTerms ? "bg-blue-600 border-blue-600" : "border-white/10 bg-[#0f172a]/50"}`}
                >
                  {formData.agreeToTerms && (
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
              <span className="ml-3 text-xs font-medium text-[#94a3b8]">
                I agree to the{" "}
                <a
                  href="#"
                  className="text-blue-400 hover:text-blue-300 transition-colors underline decoration-blue-400/30"
                >
                  Terms of Service
                </a>{" "}
                and{" "}
                <a
                  href="#"
                  className="text-blue-400 hover:text-blue-300 transition-colors underline decoration-blue-400/30"
                >
                  Privacy Policy
                </a>
              </span>
            </label>

            {/* Sign Up Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 group disabled:opacity-70"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  Create Free Account
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center my-8">
            <div className="flex-1 border-t border-white/5"></div>
            <span className="px-4 text-[#64748b] text-xs font-bold uppercase tracking-widest">
              or sign up with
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

          {/* Sign In Link */}
          <p className="text-center mt-8 text-[#94a3b8] font-medium">
            Already have an account?{" "}
            <Link
              to="/signin"
              title="Sign In"
              className="font-bold text-blue-400 hover:text-blue-300 transition-colors inline-flex items-center gap-1 group"
            >
              Sign in
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignUp;
