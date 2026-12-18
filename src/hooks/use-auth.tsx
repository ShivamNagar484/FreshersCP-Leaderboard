import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";

type AuthState = { ready: boolean; email: string | null };

const AuthContext = createContext<AuthState>({ ready: false, email: null });

/** The one place that listens for sign-in and sign-out. Mounted once in the root route. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ ready: false, email: null });

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setState({ ready: true, email: data.session?.user.email ?? null });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ ready: true, email: session?.user.email ?? null });
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
