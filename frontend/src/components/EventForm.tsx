import { useState } from "react";
import type { FormEvent } from "react";

import { toDateTimeLocalValue } from "../lib/format";
import type { Event } from "../types/api";
import { Feedback, FieldError } from "./States";
import { inputClass, labelClass, primaryButton, secondaryButton } from "./ui";

export interface EventFormValues {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  startsAt: string;
  endsAt: string;
  price: string;
  totalSeats: string;
}

interface EventFormProps {
  mode: "create" | "edit";
  event?: Event;
  submitting: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (values: EventFormValues) => void;
  onCancelEdit?: () => void;
}

export function EventForm({
  mode,
  event,
  submitting,
  error,
  fieldErrors,
  onSubmit,
  onCancelEdit,
}: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(() => ({
    code: event?.code ?? "",
    name: event?.name ?? "",
    description: event?.description ?? "",
    venue: event?.venue ?? "",
    category: event?.category ?? "",
    startsAt: event ? toDateTimeLocalValue(event.starts_at) : "",
    endsAt: event ? toDateTimeLocalValue(event.ends_at) : "",
    price: event?.price ?? "",
    totalSeats: event ? String(event.total_seats) : "",
  }));

  const editing = mode === "edit";
  const minimumDateTime = toDateTimeLocalValue(new Date().toISOString());

  function update(field: keyof EventFormValues, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? <Feedback tone="error">{error}</Feedback> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event-code" className={labelClass}>
            Event code
          </label>
          <input
            id="event-code"
            type="text"
            required
            maxLength={32}
            pattern="[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]"
            disabled={editing}
            className={inputClass}
            placeholder="SUMMER-2026"
            value={values.code}
            onChange={(changeEvent) => update("code", changeEvent.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">
            {editing
              ? "The event code cannot be changed."
              : "3–32 characters: letters, digits, and hyphens."}
          </p>
          <FieldError message={fieldErrors.code} />
        </div>

        <div>
          <label htmlFor="event-name" className={labelClass}>
            Name
          </label>
          <input
            id="event-name"
            type="text"
            required
            maxLength={200}
            className={inputClass}
            value={values.name}
            onChange={(changeEvent) => update("name", changeEvent.target.value)}
          />
          <FieldError message={fieldErrors.name} />
        </div>

        <div>
          <label htmlFor="event-venue" className={labelClass}>
            Venue
          </label>
          <input
            id="event-venue"
            type="text"
            required
            maxLength={200}
            className={inputClass}
            value={values.venue}
            onChange={(changeEvent) =>
              update("venue", changeEvent.target.value)
            }
          />
          <FieldError message={fieldErrors.venue} />
        </div>

        <div>
          <label htmlFor="event-category" className={labelClass}>
            Category
          </label>
          <input
            id="event-category"
            type="text"
            required
            maxLength={100}
            className={inputClass}
            value={values.category}
            onChange={(changeEvent) =>
              update("category", changeEvent.target.value)
            }
          />
          <FieldError message={fieldErrors.category} />
        </div>

        <div>
          <label htmlFor="event-starts-at" className={labelClass}>
            Starts at
          </label>
          <input
            id="event-starts-at"
            type="datetime-local"
            required
            min={minimumDateTime}
            className={inputClass}
            value={values.startsAt}
            onChange={(changeEvent) =>
              update("startsAt", changeEvent.target.value)
            }
          />
          <FieldError message={fieldErrors.starts_at} />
        </div>

        <div>
          <label htmlFor="event-ends-at" className={labelClass}>
            Ends at
          </label>
          <input
            id="event-ends-at"
            type="datetime-local"
            required
            min={values.startsAt || minimumDateTime}
            className={inputClass}
            value={values.endsAt}
            onChange={(changeEvent) =>
              update("endsAt", changeEvent.target.value)
            }
          />
          <FieldError message={fieldErrors.ends_at} />
        </div>

        <div>
          <label htmlFor="event-price" className={labelClass}>
            Ticket price
          </label>
          <input
            id="event-price"
            type="number"
            required
            min={0}
            step="0.01"
            className={inputClass}
            value={values.price}
            onChange={(changeEvent) => update("price", changeEvent.target.value)}
          />
          <FieldError message={fieldErrors.price} />
        </div>

        <div>
          <label htmlFor="event-total-seats" className={labelClass}>
            Total seats
          </label>
          <input
            id="event-total-seats"
            type="number"
            required
            min={1}
            step={1}
            disabled={editing}
            className={inputClass}
            value={values.totalSeats}
            onChange={(changeEvent) =>
              update("totalSeats", changeEvent.target.value)
            }
          />
          <p className="mt-1 text-xs text-slate-500">
            {editing
              ? "Use Add seats to increase capacity."
              : "Available seats are initialised to this value."}
          </p>
          <FieldError message={fieldErrors.total_seats} />
        </div>
      </div>

      <div>
        <label htmlFor="event-description" className={labelClass}>
          Description
        </label>
        <textarea
          id="event-description"
          rows={4}
          maxLength={2000}
          className={inputClass}
          value={values.description}
          onChange={(changeEvent) =>
            update("description", changeEvent.target.value)
          }
        />
        <FieldError message={fieldErrors.description} />
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className={primaryButton} disabled={submitting}>
          {submitting
            ? "Saving…"
            : editing
              ? "Save changes"
              : "Create event"}
        </button>
        {editing && onCancelEdit ? (
          <button
            type="button"
            className={secondaryButton}
            onClick={onCancelEdit}
            disabled={submitting}
          >
            Cancel edit
          </button>
        ) : null}
      </div>
    </form>
  );
}
