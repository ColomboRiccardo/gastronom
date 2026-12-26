"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { type AppUser } from "@/lib/auth/types";
import { type Language } from "@/lib/i18n/translate";

interface AuthContextType {
  user: AppUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signup: (
    name: string,
    email: string,
    password: string,
    language: Language,
  ) => Promise<{ ok: boolean; error?: string; needsEmailConfirmation?: boolean }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchCurrentUser(): Promise<AppUser | null> {
  const res = await fetch("/api/auth/me");
  if (!res.ok) return null;
  const data = (await res.json()) as { user: AppUser | null };
  return data.user;
}

export const AuthProvider = ({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser: AppUser | null;
}) => {
  const [user, setUser] = useState<AppUser | null>(initialUser);
  const [isLoading, setIsLoading] = useState(false);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let mounted = true;

    const refreshUser = async () => {
      try {
        const currentUser = await fetchCurrentUser();
        if (mounted) setUser(currentUser);
      } catch (error) {
        console.error("Failed to refresh auth state:", error);
        if (mounted) setUser(null);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        void refreshUser();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: error.message };

      const currentUser = await fetchCurrentUser();
      if (!currentUser) {
        await supabase.auth.signOut();
        setUser(null);
        return { ok: false, error: "This account is closed. Contact the shop if you need access." };
      }
      setUser(currentUser);
      return { ok: true };
    },
    [supabase],
  );

  const signup = useCallback(
    async (name: string, email: string, password: string, language: Language) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        // The Supabase email templates read `language` to pick their wording.
        options: { data: { name, language } },
      });
      if (error) return { ok: false, error: error.message };
      // Supabase only returns a session when no email confirmation is required.
      return { ok: true, needsEmailConfirmation: !data.session };
    },
    [supabase],
  );

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, [supabase]);

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, isLoading, login, signup, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
