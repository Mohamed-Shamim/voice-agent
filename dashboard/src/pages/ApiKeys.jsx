import React, { useContext } from "react";
import { Layout } from "../components/Layout";
import { KeyTable } from "../components/KeyTable";
import { CreateKeyModal } from "../components/CreateKeyModal";
import { useApiKeys } from "../hooks/useApiKeys";
import AppContext from "../context/AppContext";

export function ApiKeys() {
  const { keys, loading, createKey, deleteKey } = useApiKeys();
  const { showCreateModal, setShowCreateModal, notify } =
    useContext(AppContext);

  const handleCreateKey = async (name) => {
    try {
      await createKey(name);
    } catch (error) {
      console.error("Error creating key:", error);
    }
  };

  return (
    <Layout>
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            API Keys
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Manage your API keys for integration
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium transition-colors"
        >
          + Create Key
        </button>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden">
        <KeyTable keys={keys} loading={loading} onDelete={deleteKey} />
      </div>

      <CreateKeyModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateKey}
      />
    </Layout>
  );
}
