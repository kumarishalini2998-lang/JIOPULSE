import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GoogleIcon } from "@/components/auth/GoogleIcon";

// AuthLink: a link styled for auth pages that preserves the returnTo query param.
export function AuthLink({ to, returnTo, className = "", children, ...rest }) {
  const target = returnTo ? `${to}?returnTo=${encodeURIComponent(returnTo)}` : to;
  return (
    <Link to={target} className={className} {...rest}>
      {children}
    </Link>
  );
}

// SubmitButton: a full-width primary button with a busy state.
export function SubmitButton({ busy, busyLabel = "Please wait…", children, ...rest }) {
  return (
    <Button type="submit" className="h-12 w-full bg-[hsl(215_100%_46%)] hover:bg-[hsl(215_100%_42%)]" disabled={busy} {...rest}>
      {busy ? busyLabel : children}
    </Button>
  );
}

// AuthError: an inline error message shown above the form.
export function AuthError({ children }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {children}
    </div>
  );
}

// GoogleButton: a styled button for Google OAuth (disabled stub — backend has no OAuth).
export function GoogleButton({ children = "Continue with Google", ...rest }) {
  return (
    <Button variant="outline" className="h-12 w-full" disabled {...rest}>
      <GoogleIcon />
      <span className="ml-2">{children}</span>
    </Button>
  );
}

// OrDivider: a centered "or" divider between OAuth and email login.
export function OrDivider() {
  return (
    <div className="relative my-4">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t" />
      </div>
      <div className="relative flex justify-center text-xs uppercase">
        <span className="bg-background px-2 text-muted-foreground">Or</span>
      </div>
    </div>
  );
}
