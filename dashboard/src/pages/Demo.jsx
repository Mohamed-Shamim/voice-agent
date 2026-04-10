import React, { useState } from "react";
import { Layout } from "../components/Layout";
import { CopyButton } from "../components/CopyButton";
import { useApiKeys } from "../hooks/useApiKeys";

export function Demo() {
  const { keys } = useApiKeys();
  const [selectedKeyId, setSelectedKeyId] = useState(keys[0]?.id);

  const selectedKey = keys.find((k) => k.id === selectedKeyId);
  const embedCode = selectedKey
    ? `<script 
  src="http://localhost:3000/widget.js"
  data-ws-url="ws://localhost:3000/voice"
  data-api-key="${selectedKey.id}"
></script>
<div id="voice-widget"></div>`
    : "<!-- Select a key to generate embed code -->";

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Widget Demo
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          See how your voice widget looks in action
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Preview
          </h2>
          {keys.length === 0 ? (
            <div className="bg-gray-50 dark:bg-gray-800 rounded p-8 text-center text-gray-600 dark:text-gray-400">
              <p>Create an API key first to see the preview</p>
            </div>
          ) : (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Select API Key
                </label>
                <select
                  value={selectedKeyId}
                  onChange={(e) => setSelectedKeyId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {keys.map((key) => (
                    <option key={key.id} value={key.id}>
                      {key.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bg-gray-50 dark:bg-gray-800 rounded p-8 text-center text-gray-600 dark:text-gray-400 h-64 flex items-center justify-center">
                <p>Widget preview would render here</p>
              </div>
            </>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Embed Code
          </h2>
          <div className="bg-gray-900 dark:bg-gray-950 text-gray-100 p-4 rounded font-mono text-sm overflow-x-auto mb-4">
            <pre>{embedCode}</pre>
          </div>
          <CopyButton text={embedCode} label="Copy Embed Code" />
        </div>
      </div>
    </Layout>
  );
}
