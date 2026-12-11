import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { api } from "../lib/api";
import { AUTH_EXPIRED_EVENT, authStorage } from "../lib/auth-storage";
import type { RegisterPayload, User } from "../types/api";
import { AuthContext, type AuthContextValue, type AuthStatus } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    authStorage.getToken() ? "loading" : "anonymous",
  );

  useEffect(() => {
    if (!authStorage.getToken()) {
      return;
    }

    let active = true;
    api
      .getMe()
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        setStatus("authenticated");
      })
      .catch(() => {
        if (!active) return;
        authStorage.clearToken();
        setUser(null);
        setStatus("anonymous");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleExpired() {
      setUser(null);
      setStatus("anonymous");
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const token = await api.login({ email, password });
    authStorage.setToken(token.access_token);

    try {
      const currentUser = await api.getMe();
      setUser(currentUser);
      setStatus("authenticated");
      return currentUser;
    } catch (error) {
      authStorage.clearToken();
      setUser(null);
      setStatus("anonymous");
      throw error;
    }
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload) => {
      await api.register(payload);
      return login(payload.email, payload.password);
    },
    [login],
  );

  const logout = useCallback(() => {
    authStorage.clearToken();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
