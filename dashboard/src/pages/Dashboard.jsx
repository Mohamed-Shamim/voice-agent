import React, { useContext } from "react";
import { Layout } from "../components/Layout";
import AppContext from "../context/AppContext";

export function Dashboard({ keyCount, loading }) {
  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Dashboard
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Welcome to your Voice API dashboard
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          label="Active API Keys"
          value={loading ? "-" : keyCount}
          icon="🔑"
        />
        <StatCard
          label="Integration Status"
          value="Active"
          icon="✓"
          className="text-green-600"
        />
        <StatCard label="Plan" value="Startup" icon="⭐" />
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <QuickLink
          title="Manage API Keys"
          description="Create, view, and delete API keys"
          href="/keys"
        />
        <QuickLink
          title="Demo Widget"
          description="Preview your embedded widget"
          href="/demo"
        />
        <QuickLink
          title="Install Guide"
          description="Get embed code and integration snippet"
          href="/install"
        />
        <QuickLink
          title="Documentation"
          description="Full API reference and examples"
          href="/docs"
        />
      </div>
    </Layout>
  );
}

function StatCard({ label, value, icon, className = "" }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
            {label}
          </p>
          <p
            className={`text-3xl font-bold mt-2 ${className} text-gray-900 dark:text-white`}
          >
            {value}
          </p>
        </div>
        <span className="text-2xl">{icon}</span>
      </div>
    </div>
  );
}

function QuickLink({ title, description, href }) {
  return (
    <a
      href={href}
      className="block bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-6 hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-md transition-all"
    >
      <h3 className="font-semibold text-gray-900 dark:text-white">{title}</h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
        {description}
      </p>
    </a>
  );
}
