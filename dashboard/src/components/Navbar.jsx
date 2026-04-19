import { Bell, LogOut } from "lucide-react";
import React, { useContext } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import AppContext from "../context/AppContext";

export function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useContext(AppContext);

  return (
    <nav className="sticky top-0 z-50 bg-white/70 dark:bg-gray-950/70 backdrop-blur-md border-b border-gray-200/50 dark:border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => navigate("/dashboard")}
          >
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 via-indigo-600 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20">
              <span className="text-white font-black text-xs tracking-tighter uppercase italic">
                vami
              </span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              vami
              <span className="premium-gradient-text text-purple-600 dark:text-purple-400">
                Voice
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-6">
            <button className="relative text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 transition-colors">
              <Bell size={20} />
              <span className="absolute top-0 right-0 w-2 h-2 bg-fuchsia-500 rounded-full"></span>
            </button>
            <div className="flex items-center gap-3">
              {user ? (
                <>
                  <div className="flex flex-col items-end hidden sm:flex">
                    <span className="text-sm font-bold text-gray-900 dark:text-white leading-none">
                      {user.name || "User"}
                    </span>
                    <span className="text-[10px] text-gray-500 font-medium">
                      {user.email}
                    </span>
                  </div>
                  <img
                    src={user.image || "https://i.pravatar.cc/150?img=68"}
                    alt="Profile"
                    className="w-10 h-10 rounded-xl border-2 border-indigo-500/30 p-0.5 shadow-lg"
                  />
                  <button
                    onClick={logout}
                    className="ml-2 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 p-2 rounded-xl transition-all border border-red-500/20 group"
                    title="Logout"
                  >
                    <LogOut
                      size={18}
                      className="group-hover:translate-x-0.5 transition-transform"
                    />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => navigate("/signin")}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-6 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-blue-500/20 transition-all border border-white/10"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
