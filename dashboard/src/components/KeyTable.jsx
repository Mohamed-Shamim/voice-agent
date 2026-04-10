import React, { useContext, useState } from "react";
import AppContext from "../context/AppContext";
import { CopyButton } from "./CopyButton";

function maskKey(key) {
  if (!key || key.length < 8) return key;
  return `••••${key.slice(-4)}`;
}

export function KeyTable({ keys, loading, onDelete }) {
  const [deletingId, setDeletingId] = useState(null);
  const [revealedKeyId, setRevealedKeyId] = useState(null);

  const handleDelete = async (id) => {
    if (confirm("Are you sure? This cannot be undone.")) {
      try {
        setDeletingId(id);
        await onDelete(id);
      } finally {
        setDeletingId(null);
      }
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <p className="mt-4 text-gray-600 dark:text-gray-400">Loading keys...</p>
      </div>
    );
  }

  if (keys.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 dark:text-gray-400">No API keys yet</p>
        <p className="text-sm text-gray-500 dark:text-gray-500 mt-2">
          Create your first key to get started
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900 rounded p-3 text-sm text-blue-800 dark:text-blue-200">
        <strong>💡 Tip:</strong> Click "Reveal" to show the full API key, then
        click "Copy" to copy it to clipboard.
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700">
            <th className="text-left py-3 px-4 font-semibold text-gray-900 dark:text-gray-50">
              Name
            </th>
            <th className="text-left py-3 px-4 font-semibold text-gray-900 dark:text-gray-50">
              Key
            </th>
            <th className="text-left py-3 px-4 font-semibold text-gray-900 dark:text-gray-50">
              Created
            </th>
            <th className="text-right py-3 px-4 font-semibold text-gray-900 dark:text-gray-50">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {keys.map((key) => (
            <tr
              key={key.id}
              className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/50"
            >
              <td className="py-3 px-4">
                <span className="font-medium text-gray-900 dark:text-gray-50">
                  {key.name}
                </span>
              </td>
              <td className="py-3 px-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <code className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-gray-900 dark:text-gray-50 font-mono text-xs sm:text-sm break-all">
                    {revealedKeyId === key.id
                      ? key.key || key.value
                      : maskKey(key.key || key.value)}
                  </code>
                  {revealedKeyId !== key.id && (
                    <button
                      onClick={() => setRevealedKeyId(key.id)}
                      className="px-2 py-1 rounded text-xs bg-gray-300 text-gray-800 hover:bg-gray-400 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 transition-colors"
                      title="Click to reveal full key"
                    >
                      Reveal
                    </button>
                  )}
                  {revealedKeyId === key.id && (
                    <button
                      onClick={() => setRevealedKeyId(null)}
                      className="px-2 py-1 rounded text-xs bg-gray-300 text-gray-800 hover:bg-gray-400 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 transition-colors"
                      title="Click to hide key"
                    >
                      Hide
                    </button>
                  )}
                  <CopyButton text={key.key || key.value} label="Copy" />
                </div>
              </td>
              <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                {new Date(key.createdAt || key.created_at).toLocaleDateString()}
              </td>
              <td className="py-3 px-4 text-right">
                <button
                  onClick={() => handleDelete(key.id)}
                  disabled={deletingId === key.id}
                  className="px-3 py-1 rounded text-sm font-medium bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {deletingId === key.id ? "Deleting..." : "Delete"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
