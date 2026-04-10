import React, { useState, useContext, useEffect } from "react";
import { Navbar } from "./components/Navbar";
import { Layout } from "./components/Layout";
// import { Dashboard } from "./pages/Dashboard";
import { ApiKeys } from "./pages/ApiKeys";
import { Demo } from "./pages/Demo";
import { Install } from "./pages/Install";
import AppContext from "./context/AppContext";
import { useApiKeys } from "./hooks/useApiKeys";
import "./index.css";
import Dashboard from "./pages/Dashboard";

function Router() {
  const [currentPage, setCurrentPage] = useState("dashboard");

  const renderPage = () => {
    const { count, loading } = useApiKeys();

    switch (currentPage) {
      case "keys":
        return <ApiKeys />;
      case "demo":
        return <Demo />;
      case "install":
        return <Install />;
      case "dashboard":
      default:
        return <Dashboard keyCount={count} loading={loading} />;
    }
  };

  return (
    <>
      <Navbar />
      <nav className="bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-800 sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-4">
            {[
              { id: "dashboard", label: "Overview" },
              { id: "keys", label: "API Keys" },
              { id: "demo", label: "Live Demo" },
              { id: "install", label: "Documentation" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setCurrentPage(item.id)}
                className={`relative px-2 py-4 font-semibold text-sm transition-all duration-300 ${
                  currentPage === item.id
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                }`}
              >
                {item.label}
                {currentPage === item.id && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-full animate-in fade-in zoom-in duration-300" />
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>
      {renderPage()}
    </>
  );
}

function Notification({ message, type }) {
  if (!message) return null;

  const bgColor = type === "error" ? "bg-red-500" : "bg-green-500";

  return (
    <div
      className={`fixed top-4 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg animate-fade-in`}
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
