import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import {
  Feedback,
  FieldError,
  PageHeader,
} from "../components/States";
import {
  cardClass,
  inputClass,
  labelClass,
  pageContainer,
  primaryButton,
} from "../components/ui";
import { errorFieldErrors, errorMessage } from "../lib/errors";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string } | null;
  const destination = state?.from ?? "/events";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(destination, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
      setFieldErrors(errorFieldErrors(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`${pageContainer} max-w-lg`}>
      <PageHeader
        title="Log in"
        description="Sign in to book tickets and manage your bookings."
      />

      <form onSubmit={handleSubmit} className={cardClass} noValidate>
        {error ? (
          <div className="mb-4">
            <Feedback tone="error">{error}</Feedback>
          </div>
        ) : null}

        <div>
          <label htmlFor="login-email" className={labelClass}>
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            className={inputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FieldError message={fieldErrors.email} />
        </div>

        <div className="mt-4">
          <label htmlFor="login-password" className={labelClass}>
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <FieldError message={fieldErrors.password} />
        </div>

        <button
          type="submit"
          className={`${primaryButton} mt-6 w-full`}
          disabled={submitting}
        >
          {submitting ? "Signing in…" : "Sign in"}
        </button>

        <p className="mt-4 text-center text-sm text-slate-600">
          New here?{" "}
          <Link to="/register" className="font-semibold text-indigo-600">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
