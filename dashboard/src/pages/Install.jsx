import React from "react";
import { Layout } from "../components/Layout";
import { CopyButton } from "../components/CopyButton";

export function Install() {
  const installCode = `<!-- Basic HTML Embed -->
<script 
  src="http://localhost:3000/widget.js"
  data-ws-url="ws://localhost:3000/voice"
  data-api-key="your-api-key-here"
></script>
<div id="voice-widget"></div>`;

  const prodCode = `<!-- Production Setup -->
<script 
  src="https://your-domain.com/widget.js"
  data-ws-url="wss://your-domain.com/voice"
  data-api-key="YOUR_API_KEY"
  data-llm="gpt-4o"
  data-tts="elevenlabs"
></script>`;

  const customCode = `<!-- Custom Container -->
<div id="my-voice-widget"></div>

<script src="http://localhost:3000/widget.js"></script>
<script>
  VoiceWidget.init({
    wsUrl: 'ws://localhost:3000/voice',
    apiKey: 'your-api-key-here',
    container: '#my-voice-widget',
    theme: 'dark'
  });
</script>`;

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Installation Guide
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Get started with the Voice API widget
        </p>
      </div>

      <div className="space-y-6">
        <CodeBlock
          title="Basic HTML Embed"
          code={installCode}
          language="html"
        />
        <CodeBlock title="Production Setup" code={prodCode} language="html" />
        <CodeBlock title="Custom Container" code={customCode} language="html" />

        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900 rounded-lg p-6">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
            💡 Pro Tip
          </h3>
          <p className="text-blue-800 dark:text-blue-200 text-sm">
            Always keep your API keys secure. Never expose them on the client
            side in production. Use environment variables and backend proxies
            for sensitive operations.
          </p>
        </div>
      </div>
    </Layout>
  );
}

function CodeBlock({ title, code, language }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-6">
      <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
        {title}
      </h3>
      <div className="bg-gray-900 dark:bg-gray-950 text-gray-100 p-4 rounded font-mono text-sm overflow-x-auto mb-4">
        <pre>{code}</pre>
      </div>
      <CopyButton text={code} label="Copy Code" />
    </div>
  );
}
