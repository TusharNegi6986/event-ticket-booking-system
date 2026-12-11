import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { EmptyState, LoadingState } from "./States";
import { primaryButton } from "./ui";

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <LoadingState label="Checking your session…" />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (requireAdmin && user.role !== "ADMIN") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Admin access required"
          description="Your account does not have permission to view this page."
          action={
            <Link to="/events" className={primaryButton}>
              Back to events
            </Link>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}

export function PublicOnly({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <LoadingState label="Checking your session…" />;
  }

  if (user) {
    const state = location.state as { from?: string } | null;
    return <Navigate to={state?.from ?? "/events"} replace />;
  }

  return <>{children}</>;
}
