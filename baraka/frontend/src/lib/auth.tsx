import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { api, tokens } from "./api";
import type { Role, User } from "./types";

interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface RegisterPayload {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: Exclude<Role, "admin">;
  phone?: string;
  wilaya?: string;
  commune?: string;
  language?: string;
  association_name?: string;
  registration_number?: string;
  association_description?: string;
}

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateUser: (patch: Record<string, unknown>) => Promise<User>;
  hasRole: (...roles: Role[]) => boolean;
  isValidatedAssociation: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const { setLang } = useI18n();

  const applyUser = useCallback(
    (next: User | null) => {
      setUser(next);
      if (next?.language) setLang(next.language);
    },
    [setLang],
  );

  const refreshUser = useCallback(async () => {
    if (!tokens.access && !tokens.refresh) {
      applyUser(null);
      return;
    }
    try {
      applyUser(await api.get<User>("/auth/me/"));
    } catch {
      tokens.clear();
      applyUser(null);
    }
  }, [applyUser]);

  useEffect(() => {
    void refreshUser().finally(() => setReady(true));
    const onLogout = () => setUser(null);
    window.addEventListener("baraka:logout", onLogout);
    return () => window.removeEventListener("baraka:logout", onLogout);
  }, [refreshUser]);

  const value = useMemo<AuthState>(() => {
    const store = (data: AuthResponse) => {
      tokens.set(data.access, data.refresh);
      applyUser(data.user);
      return data.user;
    };
    return {
      user,
      ready,
      login: async (email, password) => store(await api.post<AuthResponse>("/auth/token/", { email, password })),
      register: async (payload) => store(await api.post<AuthResponse>("/auth/register/", payload)),
      logout: () => {
        tokens.clear();
        setUser(null);
      },
      refreshUser,
      updateUser: async (patch) => {
        const next = await api.patch<User>("/auth/me/", patch);
        applyUser(next);
        return next;
      },
      hasRole: (...roles) => Boolean(user && roles.includes(user.role)),
      isValidatedAssociation: Boolean(user?.role === "association" && user.association?.is_validated),
    };
  }, [user, ready, applyUser, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}
