import { createContext, useContext, useState, useEffect } from "react";

/**
 * Types d'utilisateurs:
 * - sponsor: Crée des tâches et paie
 * - contributor: Accepte les tâches et soumet
 * - admin: Vue globale et gestion
 * - guest: Juste browse
 */

const AppContext = createContext();

export function AppProvider({ children }) {
  const [theme, setTheme] = useState("dark"); // dark | light
  const [userType, setUserType] = useState("guest"); // sponsor | contributor | admin | guest
  const [rawUserRole, setRawUserRole] = useState("guest");
  const [account, setAccount] = useState(null);
  const [mounted, setMounted] = useState(false);

  // Hydrate from localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem("app-theme") || "dark";
    const savedRole = localStorage.getItem("app-role") || "guest";
    setTheme(savedTheme);
    setRawUserRole(savedRole);
    document.documentElement.setAttribute("data-theme", savedTheme);
    setMounted(true);
  }, []);

  // Toggle theme
  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("app-theme", newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  };

  // Set user role
  const setUserRole = (role) => {
    setRawUserRole(role);
    localStorage.setItem("app-role", role);
  };

  // Determine user type based on account and activity
  const determineUserType = (addr) => {
    if (!addr) return "guest";
    // In production, check user role from DB
    // For now: use saved role or default
    return rawUserRole === "sponsor" ? "sponsor" : "contributor";
  };

  // Set account info
  const setAccountInfo = (addr) => {
    setAccount(addr);
    if (addr) setUserType(determineUserType(addr));
  };

  const isAdmin = rawUserRole === "admin";

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        userType,
        setUserType,
        rawUserRole,
        setUserRole,
        account,
        setAccountInfo,
        mounted,
        isAdmin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
