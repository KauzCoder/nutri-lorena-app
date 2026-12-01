import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { auth, type AuthSession } from "@/auth";

type AuthState = {
  session: AuthSession | null;
  ready: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const lastUserId = useRef<string | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    function apply(next: AuthSession | null) {
      if (!alive) return;
      // Saiu, trocou de conta ou a sessão expirou: nada da conta anterior fica em cache.
      if (lastUserId.current && lastUserId.current !== next?.user.id) queryClient.clear();
      lastUserId.current = next?.user.id;
      setSession(next);
      setReady(true);
    }
    const unsubscribe = auth.onChange(apply);
    auth.getSession().then(apply, () => apply(null));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [queryClient]);

  const userId = session?.user.id;
  useEffect(() => {
    let alive = true;
    setIsAdmin(false);
    if (userId) {
      auth.isAdmin(userId).then(
        (value) => alive && setIsAdmin(value),
        () => undefined, // sem internet: só não mostra o atalho do painel
      );
    }
    return () => {
      alive = false;
    };
  }, [userId]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      ready,
      isAdmin,
      async signOut() {
        await queryClient.cancelQueries();
        await auth.signOut();
      },
    }),
    [session, ready, isAdmin, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
}
