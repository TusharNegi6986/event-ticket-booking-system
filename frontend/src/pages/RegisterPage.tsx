import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { Feedback, FieldError, PageHeader } from "../components/States";
import {
  cardClass,
  inputClass,
  labelClass,
  pageContainer,
  primaryButton,
} from "../components/ui";
import { errorFieldErrors, errorMessage } from "../lib/errors";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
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
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate("/events", { replace: true });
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
        title="Create account"
        description="Register to start booking tickets."
      />

      <form onSubmit={handleSubmit} className={cardClass} noValidate>
        {error ? (
          <div className="mb-4">
            <Feedback tone="error">{error}</Feedback>
          </div>
        ) : null}

        <div>
          <label htmlFor="register-name" className={labelClass}>
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <FieldError message={fieldErrors.name} />
        </div>

        <div className="mt-4">
          <label htmlFor="register-email" className={labelClass}>
            Email
          </label>
          <input
            id="register-email"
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
          <label htmlFor="register-password" className={labelClass}>
            Password
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            className={inputClass}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">
            At least 8 characters.
          </p>
          <FieldError message={fieldErrors.password} />
        </div>

        <button
          type="submit"
          className={`${primaryButton} mt-6 w-full`}
          disabled={submitting}
        >
          {submitting ? "Creating account…" : "Create account"}
        </button>

        <p className="mt-4 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-indigo-600">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
