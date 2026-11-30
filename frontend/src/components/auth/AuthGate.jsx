import { redirect } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { UserNotRegistered } from "@/components/auth/UserNotRegistered";
import { authQuery } from "@/lib/AuthContext";

class NotRegisteredError extends Error {}

/**
 * The login gate for a pathless layout route (src/routes/_authed.jsx), which gates
 * every route under src/routes/_authed/ (their URLs carry no "_authed" segment):
 *
 *   createFileRoute("/_authed")({ ssr: false, beforeLoad: requireSignedIn, errorComponent: AuthGateError })
 *
 * TanStack Router's authenticated-routes pattern: beforeLoad reads the visitor from the
 * router context (the QueryClient's cached `authQuery`, shared with useAuth()), so a
 * child's loader never runs as an anonymous visitor. Signed out → /login with the way
 * back; signed in but not a user of this app → the not-registered screen. Children read
 * the visitor with `Route.useRouteContext().user`. `ssr: false` — the server is anonymous,
 * so these pages render in the browser only, and children inherit that.
 */
export async function requireSignedIn({ location, context }) {
  const qc = context.queryClient;

  try {
    const { user, error } = await qc.ensureQueryData(authQuery);
    if (user) return { user };
    if (error?.type === "user_not_registered") throw new NotRegisteredError(error.message);
  } catch (err) {
    if (err instanceof NotRegisteredError || !(err?.status === 401 || err?.status === 403)) throw err;
    // Only authentication failures redirect to login; network/server errors reach the boundary.
  }
  throw redirect({ to: "/login", search: { returnTo: location.href, from_url: location.href }, reloadDocument: true });
}

export function AuthGateError({ error }) {
  return error instanceof NotRegisteredError ? <UserNotRegistered /> : <DefaultCatchBoundary error={error} />;
}
