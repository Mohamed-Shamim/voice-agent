import React, { createContext, useState, useCallback, useEffect } from "react";
import { adminApi } from "../api/adminApi";

const AppContext = createContext();

export function AppProvider({ children }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [notification, setNotification] = useState(null);
  const [currentPage, setCurrentPage] = useState("dashboard");

  // --- Real Data State ---
  const [agents, setAgents] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState({ agents: false, keys: false });

  const notify = useCallback((message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // --- Data Fetching ---
  const fetchAgents = useCallback(async () => {
    setLoading(prev => ({ ...prev, agents: true }));
    try {
      const data = await adminApi.agents.list();
      setAgents(data.agents || []);
    } catch (err) {
      notify("Failed to load agents: " + err.message, "error");
    } finally {
      setLoading(prev => ({ ...prev, agents: false }));
    }
  }, [notify]);

  const fetchKeys = useCallback(async () => {
    setLoading(prev => ({ ...prev, keys: true }));
    try {
      const data = await adminApi.keys.list();
      setApiKeys(data.keys || []);
    } catch (err) {
      notify("Failed to load API keys: " + err.message, "error");
    } finally {
      setLoading(prev => ({ ...prev, keys: false }));
    }
  }, [notify]);

  useEffect(() => {
    fetchAgents();
    fetchKeys();
  }, [fetchAgents, fetchKeys]);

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
        fetchKeys(); // Refresh list to get masked keys
        notify("API key created!");
        return res; // Return full key data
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
        selectedKey,
        setSelectedKey,
        showCreateModal,
        setShowCreateModal,
        notification,
        notify,
        currentPage,
        setCurrentPage,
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
