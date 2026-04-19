import React, { useContext } from "react";
import {
  Routes,
  Route,
  useNavigate,
  useLocation,
  Navigate,
} from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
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
import { AnimatedBackground } from "./components/AnimatedSVGBackground";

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
  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex flex-1">
        <Sidebar title="Main Menu" />

        <main className="flex-1 overflow-y-auto">
          <AnimatedBackground />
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
        </main>
      </div>
    </div>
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
