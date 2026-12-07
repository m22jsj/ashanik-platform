import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "../api";
import type { User } from "../types";

interface AuthCtx {
  user: User | null; loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (d: Record<string, string>) => Promise<User>;
  logout: () => void; setUser: (u: User) => void;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());
  useEffect(() => {
    if (!getToken()) return;
    api<User>("/auth/me").then(setUser).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);
  const finish = (r: { user: User; token: string }) => { setToken(r.token); setUser(r.user); return r.user; };
  const login = useCallback((email: string, password: string) =>
    api<{ user: User; token: string }>("/auth/login", { method: "POST", json: { email, password } }).then(finish), []);
  const register = useCallback((d: Record<string, string>) =>
    api<{ user: User; token: string }>("/auth/register", { method: "POST", json: d }).then(finish), []);
  const logout = useCallback(() => { api("/auth/logout", { method: "POST" }).catch(() => {}); setToken(null); setUser(null); }, []);
  return <Ctx.Provider value={{ user, loading, login, register, logout, setUser }}>{children}</Ctx.Provider>;
}
