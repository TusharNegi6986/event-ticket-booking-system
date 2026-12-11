import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  EmptyState,
  ErrorState,
  Feedback,
  LoadingState,
  PageHeader,
} from "../components/States";
import {
  badgeClass,
  cardClass,
  dangerButton,
  pageContainer,
  primaryButton,
  secondaryButton,
} from "../components/ui";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatAmount, formatDateTime, hasStarted } from "../lib/format";
import type { Booking, Event } from "../types/api";

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [events, setEvents] = useState<Record<string, Event | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{
    bookingId: string;
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.listMyBookings();
      setBookings(data);

      const eventIds = [...new Set(data.map((booking) => booking.event_id))];
      const related = await Promise.all(
        eventIds.map(async (eventId) => {
          try {
            return [eventId, await api.getEvent(eventId)] as const;
          } catch {
            return [eventId, null] as const;
          }
        }),
      );
      setEvents(Object.fromEntries(related));
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCancel(bookingId: string) {
    setCancellingId(bookingId);
    setActionError(null);
    setFeedback(null);

    try {
      const updated = await api.cancelBooking(bookingId);
      setBookings((previous) =>
        previous.map((booking) =>
          booking.id === bookingId ? updated : booking,
        ),
      );
      setFeedback("Booking cancelled. Your seats have been released.");
    } catch (caught) {
      setActionError({ bookingId, message: errorMessage(caught) });
    } finally {
      setCancellingId(null);
      setConfirmingId(null);
    }
  }

  return (
    <div className={pageContainer}>
      <PageHeader
        title="My bookings"
        description="Bookings you have made, including cancelled bookings."
        action={
          <Link to="/events" className={secondaryButton}>
            Browse events
          </Link>
        }
      />

      {feedback ? (
        <div className="mb-4">
          <Feedback tone="success">{feedback}</Feedback>
        </div>
      ) : null}

      {loading ? <LoadingState label="Loading your bookings…" /> : null}
      {!loading && error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void load();
          }}
        />
      ) : null}
      {!loading && !error && bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="Find an upcoming event and book your first tickets."
          action={
            <Link to="/events" className={primaryButton}>
              Browse events
            </Link>
          }
        />
      ) : null}

      {!loading && !error && bookings.length > 0 ? (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const relatedEvent = events[booking.event_id] ?? null;
            const cancelled = booking.status === "CANCELLED";
            const eligible =
              !cancelled &&
              relatedEvent !== null &&
              !hasStarted(relatedEvent.starts_at);

            return (
              <article key={booking.id} className={cardClass}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-slate-900">
                        {relatedEvent?.name ?? "Event details unavailable"}
                      </h2>
                      <span
                        className={`${badgeClass} ${
                          cancelled
                            ? "bg-red-100 text-red-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {cancelled ? "Cancelled" : "Confirmed"}
                      </span>
                    </div>

                    {relatedEvent ? (
                      <p className="mt-1 text-sm text-slate-600">
                        {formatDateTime(relatedEvent.starts_at)} ·{" "}
                        {relatedEvent.venue}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-500">
                        This event is no longer listed.
                      </p>
                    )}
                  </div>

                  <dl className="flex gap-8 text-sm">
                    <div>
                      <dt className="text-slate-500">Tickets</dt>
                      <dd className="mt-1 font-semibold text-slate-900">
                        {booking.ticket_quantity}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Total</dt>
                      <dd className="mt-1 font-semibold text-slate-900">
                        {formatAmount(booking.total_price)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Booked {formatDateTime(booking.created_at)}
                  {booking.cancelled_at
                    ? ` · Cancelled ${formatDateTime(booking.cancelled_at)}`
                    : ""}
                </p>

                {actionError?.bookingId === booking.id ? (
                  <div className="mt-3">
                    <Feedback tone="error">{actionError.message}</Feedback>
                  </div>
                ) : null}

                {eligible ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {confirmingId === booking.id ? (
                      <>
                        <span className="text-sm text-slate-600">
                          Cancel this booking and release its seats?
                        </span>
                        <button
                          type="button"
                          className={dangerButton}
                          disabled={cancellingId === booking.id}
                          onClick={() => void handleCancel(booking.id)}
                        >
                          {cancellingId === booking.id
                            ? "Cancelling…"
                            : "Confirm cancellation"}
                        </button>
                        <button
                          type="button"
                          className={secondaryButton}
                          disabled={cancellingId === booking.id}
                          onClick={() => setConfirmingId(null)}
                        >
                          Keep booking
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={dangerButton}
                        onClick={() => {
                          setConfirmingId(booking.id);
                          setActionError(null);
                        }}
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
