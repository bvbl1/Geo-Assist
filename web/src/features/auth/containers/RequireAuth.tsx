import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Spinner } from "@/shared/ui";
import { useSession } from "../hooks/useSession";

/** Route guard: waits for the session check, then redirects guests to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === "unknown")
    return (
      <div className="grid h-64 place-items-center">
        <Spinner />
      </div>
    );
  if (status === "anonymous")
    return <Navigate to={"/login?returnTo=" + encodeURIComponent(location.pathname + location.search)} replace />;
  return <>{children}</>;
}
