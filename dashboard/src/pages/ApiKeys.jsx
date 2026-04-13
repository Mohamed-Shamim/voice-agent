import React, { useContext } from "react";
import { Layout } from "../components/Layout";
import { KeyTable } from "../components/KeyTable";
import { CreateKeyModal } from "../components/CreateKeyModal";
import { useApiKeys } from "../hooks/useApiKeys";
import AppContext from "../context/AppContext";

export function ApiKeys() {
  const { keys, loading, createKey, deleteKey } = useApiKeys();
  const { notify } = useContext(AppContext);
  const [showCreateModal, setShowCreateModal] = React.useState(false);

  const handleCreateKey = async (name) => {
    try {
      await createKey(name);
    } catch (error) {
      console.error("Error creating key:", error);
      throw error;
    }
  };

  return (
    <Layout>
      <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10 pt-4">
        {/* Subtle glow effect behind header */}
        <div className="absolute -top-10 -left-10 w-64 h-64 bg-indigo-500/20 dark:bg-indigo-500/10 rounded-full blur-[80px] -z-10 animate-pulse-slow"></div>
        
        <div>
          <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-400 mb-2 mt-4 tracking-tight">
            API Keys
          </h1>
          <p className="text-gray-600 dark:text-gray-400 max-w-lg leading-relaxed">
            Manage your API keys for strict server-to-server integration. Treat these like passwords.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white rounded-xl shadow-lg shadow-blue-500/30 font-semibold transition-all hover:-translate-y-0.5"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
          Create Key
        </button>
      </div>

      <div className="bg-white/80 dark:bg-[#111318]/80 backdrop-blur-xl rounded-2xl border border-gray-200/50 dark:border-white/5 shadow-xl shadow-gray-200/20 dark:shadow-black/40 overflow-hidden relative">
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
