import { useCallback, useEffect, useState } from "react";

import { EventForm } from "../components/EventForm";
import type { EventFormValues } from "../components/EventForm";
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
  inputClass,
  pageContainer,
  primaryButton,
  secondaryButton,
} from "../components/ui";
import { api } from "../lib/api";
import { errorFieldErrors, errorMessage } from "../lib/errors";
import {
  formatAmount,
  formatDateTime,
  toIsoFromDateTimeLocal,
} from "../lib/format";
import type {
  Event,
  EventCreatePayload,
  EventUpdatePayload,
} from "../types/api";

function byStartsAt(first: Event, second: Event): number {
  return first.starts_at.localeCompare(second.starts_at);
}

interface EventAdminCardProps {
  event: Event;
  busy: boolean;
  error?: string;
  onEdit: () => void;
  onAddSeats: (seats: number) => void;
  onDelete: () => void;
}

function EventAdminCard({
  event,
  busy,
  error,
  onEdit,
  onAddSeats,
  onDelete,
}: EventAdminCardProps) {
  const [seats, setSeats] = useState("10");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const seatsValue = Number(seats);
  const seatsValid = Number.isInteger(seatsValue) && seatsValue > 0;

  return (
    <article className={cardClass}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              {event.name}
            </h2>
            <span className={`${badgeClass} bg-slate-100 text-slate-600`}>
              {event.code}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {event.category} · {event.venue} ·{" "}
            {formatDateTime(event.starts_at)}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {formatAmount(event.price)} per ticket ·{" "}
            {event.available_seats} of {event.total_seats} seats available
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={secondaryButton}
            onClick={onEdit}
            disabled={busy}
          >
            Edit
          </button>
          {confirmDelete ? (
            <>
              <button
                type="button"
                className={dangerButton}
                onClick={onDelete}
                disabled={busy}
              >
                {busy ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
              >
                Keep
              </button>
            </>
          ) : (
            <button
              type="button"
              className={dangerButton}
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {error ? (
        <div className="mt-3">
          <Feedback tone="error">{error}</Feedback>
        </div>
      ) : null}

      <form
        className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-end"
        onSubmit={(formEvent) => {
          formEvent.preventDefault();
          if (seatsValid) onAddSeats(seatsValue);
        }}
      >
        <div className="sm:max-w-40">
          <label
            htmlFor={`add-seats-${event.id}`}
            className="block text-sm font-medium text-slate-700"
          >
            Add seats
          </label>
          <input
            id={`add-seats-${event.id}`}
            type="number"
            min={1}
            step={1}
            className={inputClass}
            value={seats}
            onChange={(changeEvent) => setSeats(changeEvent.target.value)}
          />
        </div>
        <button
          type="submit"
          className={primaryButton}
          disabled={busy || !seatsValid}
        >
          {busy ? "Working…" : "Add seats"}
        </button>
        {!seatsValid ? (
          <p className="text-xs text-red-600">
            Enter a whole number of at least 1.
          </p>
        ) : null}
      </form>
    </article>
  );
}

export default function AdminPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Event | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formFieldErrors, setFormFieldErrors] = useState<
    Record<string, string>
  >({});

  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setEvents(await api.listEvents());
      setLoadError(null);
    } catch (caught) {
      setLoadError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function clearFormState() {
    setFormError(null);
    setFormFieldErrors({});
  }

  function startEditing(event: Event) {
    setEditing(event);
    setFeedback(null);
    clearFormState();
  }

  async function handleFormSubmit(values: EventFormValues) {
    clearFormState();

    if (!editing) {
      const totalSeats = Number(values.totalSeats);
      if (!Number.isInteger(totalSeats) || totalSeats < 1) {
        setFormError("Total seats must be a whole number of at least 1.");
        return;
      }
    }

    setSaving(true);
    setFeedback(null);

    try {
      if (editing) {
        const payload: EventUpdatePayload = {
          name: values.name.trim(),
          description: values.description.trim()
            ? values.description.trim()
            : null,
          venue: values.venue.trim(),
          category: values.category.trim(),
          starts_at: toIsoFromDateTimeLocal(values.startsAt),
          ends_at: toIsoFromDateTimeLocal(values.endsAt),
          price: values.price.trim(),
        };
        const updated = await api.updateEvent(editing.id, payload);
        setEvents((previous) =>
          previous
            .map((event) => (event.id === updated.id ? updated : event))
            .sort(byStartsAt),
        );
        setEditing(null);
        setFeedback("Event updated.");
      } else {
        const payload: EventCreatePayload = {
          code: values.code.trim().toUpperCase(),
          name: values.name.trim(),
          description: values.description.trim()
            ? values.description.trim()
            : null,
          venue: values.venue.trim(),
          category: values.category.trim(),
          starts_at: toIsoFromDateTimeLocal(values.startsAt),
          ends_at: toIsoFromDateTimeLocal(values.endsAt),
          price: values.price.trim(),
          total_seats: Number(values.totalSeats),
        };
        const created = await api.createEvent(payload);
        setEvents((previous) => [...previous, created].sort(byStartsAt));
        setFormVersion((version) => version + 1);
        setFeedback("Event created.");
      }
    } catch (caught) {
      setFormError(errorMessage(caught));
      setFormFieldErrors(errorFieldErrors(caught));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(event: Event) {
    setBusyId(event.id);
    setActionErrors((previous) => {
      const next = { ...previous };
      delete next[event.id];
      return next;
    });
    setFeedback(null);

    try {
      await api.deleteEvent(event.id);
      setEvents((previous) =>
        previous.filter((candidate) => candidate.id !== event.id),
      );
      if (editing?.id === event.id) {
        setEditing(null);
        clearFormState();
      }
      setFeedback("Event deleted.");
    } catch (caught) {
      setActionErrors((previous) => ({
        ...previous,
        [event.id]: errorMessage(caught),
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddSeats(event: Event, seats: number) {
    setBusyId(event.id);
    setActionErrors((previous) => {
      const next = { ...previous };
      delete next[event.id];
      return next;
    });
    setFeedback(null);

    try {
      const updated = await api.addSeats(event.id, seats);
      setEvents((previous) =>
        previous
          .map((candidate) =>
            candidate.id === updated.id ? updated : candidate,
          )
          .sort(byStartsAt),
      );
      setFeedback(`Added ${seats} seat(s) to ${updated.name}.`);
    } catch (caught) {
      setActionErrors((previous) => ({
        ...previous,
        [event.id]: errorMessage(caught),
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={pageContainer}>
      <PageHeader
        title="Admin dashboard"
        description="Create events, update details, add seats, and delete events."
      />

      {feedback ? (
        <div className="mb-4">
          <Feedback tone="success">{feedback}</Feedback>
        </div>
      ) : null}

      <section className={`${cardClass} mb-8`}>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          {editing ? `Edit ${editing.name}` : "Create event"}
        </h2>
        <EventForm
          key={editing ? `edit-${editing.id}` : `create-${formVersion}`}
          mode={editing ? "edit" : "create"}
          event={editing ?? undefined}
          submitting={saving}
          error={formError}
          fieldErrors={formFieldErrors}
          onSubmit={(values) => void handleFormSubmit(values)}
          onCancelEdit={
            editing
              ? () => {
                  setEditing(null);
                  clearFormState();
                }
              : undefined
          }
        />
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Upcoming events
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          The event listing endpoint returns upcoming events only, so past
          events are not shown here.
        </p>

        {loading ? <LoadingState label="Loading events…" /> : null}
        {!loading && loadError ? (
          <ErrorState
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError(null);
              void load();
            }}
          />
        ) : null}
        {!loading && !loadError && events.length === 0 ? (
          <EmptyState
            title="No upcoming events"
            description="Create an event with the form above."
          />
        ) : null}
        {!loading && !loadError && events.length > 0 ? (
          <div className="space-y-4">
            {events.map((event) => (
              <EventAdminCard
                key={event.id}
                event={event}
                busy={busyId === event.id}
                error={actionErrors[event.id]}
                onEdit={() => startEditing(event)}
                onDelete={() => void handleDelete(event)}
                onAddSeats={(seats) => void handleAddSeats(event, seats)}
              />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
