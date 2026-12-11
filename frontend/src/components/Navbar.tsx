import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { primaryButton, secondaryButton } from "./ui";

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? "bg-indigo-50 text-indigo-700"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;
}

export function Navbar() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/events");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <Link
          to="/events"
          className="text-lg font-bold tracking-tight text-slate-900"
        >
          Event<span className="text-indigo-600">Tickets</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
          <NavLink to="/events" className={navLinkClass}>
            Events
          </NavLink>
          {user ? (
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
          ) : null}
          {user?.role === "ADMIN" ? (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          ) : null}

          {status === "loading" ? (
            <span className="px-3 py-2 text-sm text-slate-400">
              Checking session…
            </span>
          ) : null}

          {user ? (
            <div className="flex items-center gap-2 sm:ml-2">
              <span className="hidden max-w-40 truncate text-sm text-slate-600 sm:inline">
                {user.name}
              </span>
              <button type="button" onClick={handleLogout} className={secondaryButton}>
                Log out
              </button>
            </div>
          ) : null}

          {status === "anonymous" ? (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Log in
              </NavLink>
              <Link to="/register" className={`${primaryButton} sm:ml-2`}>
                Create account
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
