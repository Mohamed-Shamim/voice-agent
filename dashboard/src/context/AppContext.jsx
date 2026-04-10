import React, { createContext, useState, useCallback } from "react";

const AppContext = createContext();

export function AppProvider({ children }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [notification, setNotification] = useState(null);

  const notify = useCallback((message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  return (
    <AppContext.Provider
      value={{
        selectedKey,
        setSelectedKey,
        showCreateModal,
        setShowCreateModal,
        notification,
        notify,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export default AppContext;
