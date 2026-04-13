import React, { useContext } from "react";
import {
  Routes,
  Route,
  useNavigate,
  useLocation,
  Navigate,
} from "react-router-dom";
import { Navbar } from "./components/Navbar";
import AppContext from "./context/AppContext";
import { useApiKeys } from "./hooks/useApiKeys";
import "./index.css";

// Pages
import Dashboard from "./pages/Dashboard";
import Usage from "./pages/Usage";
import VoiceAgents from "./pages/VoiceAgents";
import SetupWizard from "./pages/SetupWizard";
import { ApiKeys } from "./pages/ApiKeys";
import { Demo } from "./pages/Demo";
import { Install } from "./pages/Install";
import { HeadlessDemo } from "./pages/HeadlessDemo";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import EmailVerificationPage from "./pages/EmailVerificationPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

function DashboardWrapper() {
  const { count, loading } = useApiKeys();
  return <Dashboard keyCount={count} loading={loading} />;
}

// Redirect authenticated users away from auth pages
const RedirectAuthenticatedUser = ({ children }) => {
  const { isAuthenticated, user } = useContext(AppContext);

  if (isAuthenticated && user?.isVerified) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Protect routes that require authentication
const ProtectRoute = ({ children }) => {
  const { isAuthenticated, user, isCheckingAuth } = useContext(AppContext);

  if (isCheckingAuth) return <LoadingScreen />;

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace />;
  }

  if (!user?.isVerified) {
    return <Navigate to="/verify-email" replace />;
  }

  return children;
};

const LoadingScreen = () => (
  <div className="min-h-screen bg-[#020617] flex items-center justify-center text-white">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
  </div>
);

function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname.substring(1) || "dashboard";

  const navItems = [
    { id: "dashboard", label: "Overview", path: "/dashboard" },
    { id: "keys", label: "API Keys", path: "/keys" },
    { id: "demo", label: "Live Demo", path: "/demo" },
    { id: "install", label: "Documentation", path: "/install" },
  ];

  const showSecondaryNav = ["dashboard", "keys", "demo", "install"].includes(currentPath);

  return (
    <>
      <Navbar />
      {showSecondaryNav && (
        <nav className="bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-800 sticky top-16 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex gap-4">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.path)}
                  className={`relative px-2 py-4 font-semibold text-sm transition-all duration-300 ${
                    currentPath === item.id ||
                    (item.id === "dashboard" && currentPath === "dashboard")
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                  }`}
                >
                  {item.label}
                  {(currentPath === item.id ||
                    (item.id === "dashboard" && currentPath === "dashboard")) && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-full animate-in fade-in zoom-in duration-300" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}

      <div className="pt-4">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardWrapper />} />
          <Route path="/keys" element={<ApiKeys />} />
          <Route path="/usage" element={<Usage />} />
          <Route path="/agents" element={<VoiceAgents />} />
          <Route path="/demo" element={<Demo />} />
          <Route path="/sdk" element={<HeadlessDemo />} />
          <Route path="/install" element={<Install />} />
          <Route path="/wizard" element={<SetupWizard />} />
        </Routes>
      </div>
    </>
  );
}

function Router() {
  const { isCheckingAuth } = useContext(AppContext);
  if (isCheckingAuth) return <LoadingScreen />;

  return (
    <Routes>
      <Route
        path="/signin"
        element={
          <RedirectAuthenticatedUser>
            <SignIn />
          </RedirectAuthenticatedUser>
        }
      />
      <Route
        path="/signup"
        element={
          <RedirectAuthenticatedUser>
            <SignUp />
          </RedirectAuthenticatedUser>
        }
      />
      <Route path="/verify-email" element={<EmailVerificationPage />} />
      <Route
        path="/forgot-password"
        element={
          <RedirectAuthenticatedUser>
            <ForgotPasswordPage />
          </RedirectAuthenticatedUser>
        }
      />
      <Route
        path="/reset-password/:token"
        element={
          <RedirectAuthenticatedUser>
            <ResetPasswordPage />
          </RedirectAuthenticatedUser>
        }
      />
      <Route
        path="/*"
        element={
          <ProtectRoute>
            <DashboardLayout />
          </ProtectRoute>
        }
      />
    </Routes>
  );
}

function Notification({ message, type }) {
  if (!message) return null;
  const bgColor = type === "error" ? "bg-red-500" : "bg-green-500";
  return (
    <div
      className={`fixed top-4 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in`}
    >
      {message}
    </div>
  );
}

export default function App() {
  const { notification } = useContext(AppContext);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Router />
      <Notification message={notification?.message} type={notification?.type} />
    </div>
  );
}
