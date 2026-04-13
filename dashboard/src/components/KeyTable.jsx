import React, { useState } from "react";
import { CopyButton } from "./CopyButton";

function maskKey(key) {
  if (!key || key.length < 16) return "••••••••••••••••";
  return `${key.slice(0, 8)}••••••••••••${key.slice(-4)}`;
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
      <div className="flex flex-col items-center justify-center py-20">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="mt-4 text-gray-500 font-medium animate-pulse">Loading secure keys...</p>
      </div>
    );
  }

  if (keys.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
        <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"></path></svg>
        </div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No API keys generated</h3>
        <p className="text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
          Create your first API key to start connecting external apps to your voice infrastructure.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full relative">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase bg-gray-50/50 dark:bg-[#1a1d24]/50 text-gray-500 dark:text-gray-400 border-b border-gray-200/50 dark:border-gray-800">
            <tr>
              <th className="px-6 py-4 font-semibold tracking-wider">Key Name</th>
              <th className="px-6 py-4 font-semibold tracking-wider">Secret Key</th>
              <th className="px-6 py-4 font-semibold tracking-wider">Created</th>
              <th className="px-6 py-4 font-semibold tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
            {keys.map((key) => {
              const isRevealed = revealedKeyId === key.id;
              const rawKey = key.key || key.value;
              
              return (
                <tr
                  key={key.id}
                  className="bg-transparent hover:bg-gray-50/80 dark:hover:bg-gray-800/20 transition-all duration-200 group"
                >
                  <td className="px-6 py-5 align-middle">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-100 to-blue-50 dark:from-indigo-900/40 dark:to-blue-900/20 flex items-center justify-center border border-indigo-200/50 dark:border-indigo-800/30">
                        <svg className="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"></path></svg>
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-gray-100 text-base">
                        {key.name || "Unnamed Key"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-5 align-middle">
                    <div className="flex items-center gap-3">
                      <div className="relative group/code">
                        <code className="block bg-gray-100/50 dark:bg-black/40 px-3 py-1.5 rounded-md font-mono text-xs sm:text-sm text-gray-800 dark:text-gray-300 border border-gray-200/50 dark:border-white/5 tracking-wider transition-colors group-hover/code:border-indigo-500/30">
                          {isRevealed ? rawKey : maskKey(rawKey)}
                        </code>
                      </div>
                      
                      <button
                        onClick={() => setRevealedKeyId(isRevealed ? null : key.id)}
                        className="p-1.5 rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:text-indigo-400 dark:hover:bg-indigo-500/10 transition-colors"
                        title={isRevealed ? "Hide key" : "Reveal full key"}
                      >
                        {isRevealed ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                        )}
                      </button>
                      <CopyButton text={rawKey} label="" iconOnly />
                    </div>
                  </td>
                  <td className="px-6 py-5 align-middle">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300">
                      {new Date(key.createdAt || key.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </td>
                  <td className="px-6 py-5 align-middle text-right">
                    <button
                      onClick={() => handleDelete(key.id)}
                      disabled={deletingId === key.id}
                      className="inline-flex items-center justify-center p-2 rounded-lg text-red-500 hover:text-white hover:bg-red-500 dark:hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      title="Revoke and delete"
                    >
                      {deletingId === key.id ? (
                        <div className="w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
