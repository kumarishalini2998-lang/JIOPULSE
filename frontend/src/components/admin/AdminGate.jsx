import { Lock } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

export default function AdminGate({ children }) {
  const { user } = useAuth();
  // A client-side passcode or sessionStorage flag cannot authorize an admin API.
  // The backend enforces role checks on every privileged endpoint.
  if (user?.role === "admin") return children;

  return (
    <div className="mx-auto flex min-h-[62vh] max-w-md flex-col justify-center">
      <div className="panel p-6 sm:p-7">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 shadow-[0_0_26px_-8px_rgba(32,212,242,0.85)]">
          <Lock className="h-5 w-5 text-accent" />
        </div>

        <h1 className="mt-4 font-display text-[20px] font-extrabold tracking-tight text-foreground">Admin access</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
          This view requires an administrator account. A browser passcode cannot grant admin access.
        </p>

        <p className="mt-3.5 text-[10.5px] leading-relaxed text-muted-foreground">
          Signed in as {user?.email || "your account"}.
        </p>
      </div>
    </div>
  );
}
