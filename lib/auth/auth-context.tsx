"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authStorage, type AdminUser } from "@/lib/auth/storage";
import { authApi } from "@/lib/api/auth";

type AuthContextType = {
  isReady: boolean;
  isAuthenticated: boolean;
  user: AdminUser | null;
  setSession: (accessToken: string, refreshToken: string, user: AdminUser) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [user, setUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    const existingUser = authStorage.getUser();
    const accessToken = authStorage.getAccessToken();
    if (existingUser && accessToken) setUser(existingUser);
    setIsReady(true);
  }, []);

  useEffect(() => {
    const onSessionExpired = () => {
      authStorage.clearSession();
      setUser(null);
    };
    window.addEventListener("auth:session-expired", onSessionExpired);
    return () => window.removeEventListener("auth:session-expired", onSessionExpired);
  }, []);

  const setSession = (accessToken: string, refreshToken: string, nextUser: AdminUser) => {
    authStorage.setSession(accessToken, refreshToken, nextUser);
    setUser(nextUser);
  };

  const logout = async () => {
    const refreshToken = authStorage.getRefreshToken();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Ignore network/API failures during logout cleanup.
      }
    }
    authStorage.clearSession();
    setUser(null);
  };

  const value = useMemo<AuthContextType>(
    () => ({
      isReady,
      isAuthenticated: !!user,
      user,
      setSession,
      logout,
    }),
    [isReady, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

