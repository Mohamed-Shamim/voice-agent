import React, { createContext, useState, useCallback, useEffect } from "react";
import { authApi } from "../api/authApi";
import { adminApi } from "../api/adminApi";

const AppContext = createContext();

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  
  const [agents, setAgents] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState({ agents: false, keys: false });
  const [notification, setNotification] = useState(null);
  const [currentPage, setCurrentPage] = useState("dashboard");

  const notify = useCallback((message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // --- Auth Actions ---
  const checkAuth = useCallback(async () => {
    try {
      const data = await authApi.checkAuth();
      setUser(data.user);
      setIsAuthenticated(true);
    } catch (err) {
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const signupAction = async (email, password, name) => {
    try {
      await authApi.signup({ email, password, name });
      notify("Registration successful! Please verify your email.");
      return true;
    } catch (err) {
      notify(err.message, "error");
      return false;
    }
  };

  const loginAction = async (email, password) => {
    try {
      const data = await authApi.login({ email, password });
      setUser(data.user);
      setIsAuthenticated(true);
      notify("Welcome back!");
      return true;
    } catch (err) {
      notify(err.message, "error");
      return false;
    }
  };

  const logoutAction = async () => {
    try {
      await authApi.logout();
      setUser(null);
      setIsAuthenticated(false);
      notify("Logged out successfully");
    } catch (err) {
      notify("Logout failed", "error");
    }
  };

  const verifyEmail = async (token) => {
    try {
      await authApi.verifyEmail(token);
      notify("Email verified successfully!");
      if (user) setUser({ ...user, isVerified: true });
      return true;
    } catch (err) {
      notify(err.message, "error");
      return false;
    }
  };

  // --- Data Fetching ---
  const fetchAgents = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(prev => ({ ...prev, agents: true }));
    try {
      const data = await adminApi.agents.list();
      setAgents(data.agents || []);
    } catch (err) {
      if (err.status !== 401) notify("Failed to load agents: " + err.message, "error");
    } finally {
      setLoading(prev => ({ ...prev, agents: false }));
    }
  }, [isAuthenticated, notify]);

  const fetchKeys = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(prev => ({ ...prev, keys: true }));
    try {
      const data = await adminApi.keys.list();
      setApiKeys(data.keys || []);
    } catch (err) {
      if (err.status !== 401) notify("Failed to load API keys: " + err.message, "error");
    } finally {
      setLoading(prev => ({ ...prev, keys: false }));
    }
  }, [isAuthenticated, notify]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAgents();
      fetchKeys();
    }
  }, [isAuthenticated, fetchAgents, fetchKeys]);

  // --- Actions ---
  const addAgent = async (agentData) => {
    try {
      const res = await adminApi.agents.create(agentData);
      if (res.success) {
        setAgents(prev => [res.agent, ...prev]);
        notify("Agent created successfully!");
        return res.agent;
      }
    } catch (err) {
      notify("Failed to create agent: " + err.message, "error");
    }
    return null;
  };

  const deleteAgent = async (id) => {
    try {
      const res = await adminApi.agents.delete(id);
      if (res.success) {
        setAgents(prev => prev.filter(a => a.id !== id));
        notify("Agent deleted.");
      }
    } catch (err) {
      notify("Failed to delete agent: " + err.message, "error");
    }
  };

  const addKey = async (name) => {
    try {
      const res = await adminApi.keys.create(name);
      if (res.success) {
        fetchKeys();
        notify("API key created!");
        return res;
      }
    } catch (err) {
      notify("Failed to create key: " + err.message, "error");
    }
    return null;
  };

  const deleteKey = async (id) => {
    try {
      const res = await adminApi.keys.delete(id);
      if (res.success) {
        fetchKeys();
        notify("Key revoked.");
      }
    } catch (err) {
      notify("Failed to revoke key: " + err.message, "error");
    }
  };

  return (
    <AppContext.Provider
      value={{
        notification,
        notify,
        currentPage,
        setCurrentPage,
        logout: logoutAction,
        login: loginAction,
        signup: signupAction,
        verifyEmail,
        checkAuth,
        user,
        setUser,
        isAuthenticated,
        isCheckingAuth,
        // --- Data ---
        agents,
        apiKeys,
        loading,
        fetchAgents,
        fetchKeys,
        addAgent,
        deleteAgent,
        addKey,
        deleteKey,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export default AppContext;
