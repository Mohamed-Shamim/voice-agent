import { useState, useCallback, useContext, useEffect } from "react";
import { adminApi } from "../api/adminApi";
import AppContext from "../context/AppContext";

export function useApiKeys() {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState(0);
  const { notify } = useContext(AppContext);

  const fetchKeys = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.keys.list();
      setKeys(data.keys || []);
    } catch (error) {
      notify(`Failed to load keys: ${error.message}`, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const fetchCount = useCallback(async () => {
    try {
      const data = await adminApi.keys.count();
      setCount(data.activeKeys || 0);
    } catch (error) {
      notify(`Failed to load count: ${error.message}`, "error");
    }
  }, [notify]);

  const createKey = useCallback(
    async (name) => {
      try {
        const response = await adminApi.keys.create(name);
        // Transform the create response to match the list format
        const newKey = {
          id: response.id,
          name: name,
          owner: "",
          note: "",
          key: response.key,
          active: true,
          createdAt: new Date().toISOString(),
          lastUsed: null,
          useCount: 0,
        };
        setKeys((prev) => [...prev, newKey]);
        setCount((prev) => prev + 1);
        notify("API key created successfully");
        return newKey;
      } catch (error) {
        notify(`Failed to create key: ${error.message}`, "error");
        throw error;
      }
    },
    [notify],
  );

  const deleteKey = useCallback(
    async (id) => {
      try {
        await adminApi.keys.delete(id);
        setKeys((prev) => prev.filter((k) => k.id !== id));
        setCount((prev) => Math.max(0, prev - 1));
        notify("API key deleted");
      } catch (error) {
        notify(`Failed to delete key: ${error.message}`, "error");
        throw error;
      }
    },
    [notify],
  );

  useEffect(() => {
    fetchKeys();
    fetchCount();
  }, [fetchKeys, fetchCount]);

  return { keys, loading, count, createKey, deleteKey, refetch: fetchKeys };
}
