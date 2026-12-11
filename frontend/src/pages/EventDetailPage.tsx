import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import {
  ErrorState,
  Feedback,
  LoadingState,
} from "../components/States";
import {
  badgeClass,
  cardClass,
  inputClass,
  labelClass,
  pageContainer,
  primaryButton,
  secondaryButton,
} from "../components/ui";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import {
  formatAmount,
  formatDateTime,
  hasStarted,
} from "../lib/format";
import type { Event } from "../types/api";

export default function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { user, status } = useAuth();

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!eventId) return;

    try {
      setEvent(await api.getEvent(eventId));
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleBook(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!event) return;

    setBookError(null);
    setSuccess(null);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setBookError("Choose a whole number of at least 1 ticket.");
      return;
    }

    setSubmitting(true);
    try {
      const booking = await api.bookEvent(event.id, quantity);
      setSuccess(
        `Booking confirmed for ${booking.ticket_quantity} ticket(s). Total: ${formatAmount(
          booking.total_price,
        )}.`,
      );
      setQuantity(1);

      try {
        setEvent(await api.getEvent(event.id));
      } catch {
        // The booking succeeded; a failed refresh only means seat counts are stale.
      }
    } catch (caught) {
      setBookError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (!eventId) {
    return (
      <div className={pageContainer}>
        <ErrorState message="Event not found." />
        <div className="mt-4">
          <Link to="/events" className={secondaryButton}>
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={pageContainer}>
        <LoadingState label="Loading event…" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className={pageContainer}>
        <ErrorState
          message={error ?? "Event not found."}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void load();
          }}
        />
        <div className="mt-4">
          <Link to="/events" className={secondaryButton}>
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  const started = hasStarted(event.starts_at);
  const soldOut = event.available_seats === 0;
  const previewTotal = formatAmount(Number(event.price) * quantity);

  return (
    <div className={pageContainer}>
      <Link
        to="/events"
        className="mb-4 inline-block text-sm font-semibold text-indigo-600"
      >
        ← Back to events
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <article className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                {event.category}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                {event.name}
              </h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className={`${badgeClass} bg-slate-100 text-slate-600`}>
                {event.code}
              </span>
              <span
                className={`${badgeClass} ${
                  soldOut
                    ? "bg-red-100 text-red-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {soldOut ? "Sold out" : `${event.available_seats} seats left`}
              </span>
            </div>
          </div>

          <p className="mt-4 whitespace-pre-line text-sm text-slate-700">
            {event.description ?? "No description provided."}
          </p>

          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-500">Starts</dt>
              <dd className="mt-1 text-slate-900">
                {formatDateTime(event.starts_at)}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Ends</dt>
              <dd className="mt-1 text-slate-900">
                {formatDateTime(event.ends_at)}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Venue</dt>
              <dd className="mt-1 text-slate-900">{event.venue}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Ticket price</dt>
              <dd className="mt-1 text-slate-900">
                {formatAmount(event.price)}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Capacity</dt>
              <dd className="mt-1 text-slate-900">
                {event.available_seats} available of {event.total_seats}
              </dd>
            </div>
          </dl>
        </article>

        <aside className={`${cardClass} h-fit`}>
          <h2 className="text-lg font-semibold text-slate-900">Book tickets</h2>

          {success ? (
            <div className="mt-4">
              <Feedback tone="success">
                {success}{" "}
                <Link to="/bookings" className="font-semibold underline">
                  View my bookings
                </Link>
              </Feedback>
            </div>
          ) : null}

          {bookError ? (
            <div className="mt-4">
              <Feedback tone="error">{bookError}</Feedback>
            </div>
          ) : null}

          {status === "loading" ? (
            <LoadingState label="Checking your session…" />
          ) : null}

          {status === "anonymous" ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm text-slate-600">
                Sign in to book tickets for this event.
              </p>
              <Link
                to="/login"
                state={{ from: `/events/${event.id}` }}
                className={`${primaryButton} w-full`}
              >
                Sign in to book
              </Link>
            </div>
          ) : null}

          {user ? (
            started ? (
              <p className="mt-4 text-sm text-slate-600">
                Booking is closed because this event has already started.
              </p>
            ) : soldOut ? (
              <p className="mt-4 text-sm text-slate-600">
                All seats for this event are booked.
              </p>
            ) : (
              <form onSubmit={handleBook} className="mt-4 space-y-4" noValidate>
                <div>
                  <label htmlFor="ticket-quantity" className={labelClass}>
                    Number of tickets
                  </label>
                  <input
                    id="ticket-quantity"
                    type="number"
                    min={1}
                    max={event.available_seats}
                    step={1}
                    className={inputClass}
                    value={quantity}
                    onChange={(changeEvent) => {
                      const next = changeEvent.target.valueAsNumber;
                      setQuantity(Number.isNaN(next) ? 0 : next);
                    }}
                  />
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                  <span className="text-slate-500">Estimated total</span>
                  <span className="font-semibold text-slate-900">
                    {previewTotal}
                  </span>
                </div>

                <button
                  type="submit"
                  className={`${primaryButton} w-full`}
                  disabled={submitting}
                >
                  {submitting ? "Booking…" : "Book tickets"}
                </button>

                <p className="text-xs text-slate-500">
                  The final total and seat availability are confirmed by the
                  server.
                </p>
              </form>
            )
          ) : null}
        </aside>
      </div>
    </div>
  );
}
