import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest, loginRequest, logoutRequest, restoreSession } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ status: "loading", user: null, previewRole: null });

  useEffect(() => {
    let active = true;
    const handleExpired = () => {
      window.sessionStorage.removeItem("dairyflow.previewRole");
      setSession({ status: "guest", user: null, previewRole: null });
    };
    window.addEventListener("dairyflow:session-expired", handleExpired);
    const previewRole = window.sessionStorage.getItem("dairyflow.previewRole");
    if (previewRole) {
      setSession({ status: "preview", user: null, previewRole });
      return () => {
        active = false;
        window.removeEventListener("dairyflow:session-expired", handleExpired);
      };
    }
    restoreSession()
      .then(async (restored) => {
        if (!active) return;
        if (restored) {
          const user = await apiRequest("/auth/me");
          if (active) setSession({ status: "authenticated", user, previewRole: null });
        } else if (active) {
          setSession({ status: "guest", user: null, previewRole: null });
        }
      })
      .catch(() => {
        if (active) setSession({ status: "guest", user: null, previewRole: null });
      });
    return () => {
      active = false;
      window.removeEventListener("dairyflow:session-expired", handleExpired);
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const user = await loginRequest(email, password);
    if (!user) throw new Error("The server did not return an authenticated user.");
    window.sessionStorage.removeItem("dairyflow.previewRole");
    setSession({ status: "authenticated", user, previewRole: null });
    return user;
  }, []);

  const updateUser = useCallback((updates) => {
    setSession((current) => current.user
      ? { ...current, user: { ...current.user, ...updates } }
      : current);
  }, []);

  const startPreview = useCallback((role) => {
    window.sessionStorage.setItem("dairyflow.previewRole", role);
    setSession({ status: "preview", user: null, previewRole: role });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      window.sessionStorage.removeItem("dairyflow.previewRole");
      setSession({ status: "guest", user: null, previewRole: null });
    }
  }, []);

  const value = useMemo(() => ({
    ...session,
    signIn,
    signOut,
    updateUser,
    startPreview,
    isAuthenticated: session.status === "authenticated",
    isPreview: session.status === "preview",
  }), [session, signIn, signOut, updateUser, startPreview]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
