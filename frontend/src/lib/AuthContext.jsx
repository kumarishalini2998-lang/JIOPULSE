import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";
import { authAPI } from "@/api/restClient";
import { currentUrl } from "@/lib/authReturnTo";

/**
 * The visitor, resolved once per page load and cached in the router's QueryClient:
 * the login gate reads it with `context.queryClient.ensureQueryData(authQuery)`,
 * components with `useAuth()`. Resolves to `{ user, error }`: an anonymous visitor
 * (no token, or a 401/403) is `{ user: null, error: null }`.
 */
export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    if (!authAPI.hasToken()) return { user: null, error: null };
    try {
      const user = await authAPI.me();
      return { user, error: null };
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        // The request client clears only the rejected token; a newer login must survive.
        if (!authAPI.hasToken()) return { user: null, error: null };
      }
      throw err;
    }
  },
  staleTime: 5 * 60 * 1000,
  retry: false,
});

const AuthContext = createContext(null);

/**
 * Client-side session state. The server renders every page anonymously and the
 * query only runs in the browser after hydration, so the first client render
 * matches the server markup. Gate user-specific UI on `isLoadingAuth`.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery(authQuery);

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: !!data?.user,
      isLoadingAuth: isPending,
      authError: data?.error ?? (error ? { type: "unknown", message: error.message ?? "Failed to load session" } : null),
      refresh: () => queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: () => {
        queryClient.setQueryData(authQuery.queryKey, { user: null, error: null });
        authAPI.logout();
      },
      navigateToLogin: () => {
        window.location.href = `/login?returnTo=${encodeURIComponent(currentUrl())}`;
      },
    }),
    [data, error, isPending, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
