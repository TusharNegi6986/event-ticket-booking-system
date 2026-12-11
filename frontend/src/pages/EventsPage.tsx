import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { EventCard } from "../components/EventCard";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../components/States";
import {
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
  dateInputToIsoEnd,
  dateInputToIsoStart,
} from "../lib/format";
import type { Event, EventFilters } from "../types/api";

interface FilterFormState {
  name: string;
  venue: string;
  category: string;
  startFrom: string;
  startTo: string;
  minPrice: string;
  maxPrice: string;
}

const EMPTY_FILTERS: FilterFormState = {
  name: "",
  venue: "",
  category: "",
  startFrom: "",
  startTo: "",
  minPrice: "",
  maxPrice: "",
};

function toFilters(form: FilterFormState): EventFilters {
  const filters: EventFilters = {};
  if (form.name.trim()) filters.name = form.name.trim();
  if (form.venue.trim()) filters.venue = form.venue.trim();
  if (form.category.trim()) filters.category = form.category.trim();
  if (form.startFrom) filters.start_from = dateInputToIsoStart(form.startFrom);
  if (form.startTo) filters.start_to = dateInputToIsoEnd(form.startTo);
  if (form.minPrice.trim()) filters.min_price = form.minPrice.trim();
  if (form.maxPrice.trim()) filters.max_price = form.maxPrice.trim();
  return filters;
}

export default function EventsPage() {
  const [form, setForm] = useState<FilterFormState>(EMPTY_FILTERS);
  const [query, setQuery] = useState<EventFilters>({});
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (filters: EventFilters) => {
    const currentRequest = ++requestId.current;

    try {
      const data = await api.listEvents(filters);
      if (currentRequest !== requestId.current) return;
      setEvents(data);
      setError(null);
    } catch (caught) {
      if (currentRequest !== requestId.current) return;
      setError(errorMessage(caught));
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load(query);
  }, [load, query]);

  function startLoad() {
    setLoading(true);
    setError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startLoad();
    setQuery(toFilters(form));
  }

  function handleClear() {
    setForm(EMPTY_FILTERS);
    startLoad();
    setQuery({});
  }

  function update(field: keyof FilterFormState, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <div className={pageContainer}>
      <PageHeader
        title="Upcoming events"
        description="Search upcoming events by name, venue, category, date, or price."
      />

      <form onSubmit={handleSubmit} className={`${cardClass} mb-8`}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="filter-name" className={labelClass}>
              Search by name
            </label>
            <input
              id="filter-name"
              type="search"
              className={inputClass}
              placeholder="Event name"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className={labelClass}>
              Venue
            </label>
            <input
              id="filter-venue"
              type="search"
              className={inputClass}
              placeholder="Venue"
              value={form.venue}
              onChange={(event) => update("venue", event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-category" className={labelClass}>
              Category
            </label>
            <input
              id="filter-category"
              type="search"
              className={inputClass}
              placeholder="Category"
              value={form.category}
              onChange={(event) => update("category", event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-start-from" className={labelClass}>
              Starts on or after
            </label>
            <input
              id="filter-start-from"
              type="date"
              className={inputClass}
              value={form.startFrom}
              onChange={(event) => update("startFrom", event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-start-to" className={labelClass}>
              Starts on or before
            </label>
            <input
              id="filter-start-to"
              type="date"
              className={inputClass}
              value={form.startTo}
              onChange={(event) => update("startTo", event.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="filter-min-price" className={labelClass}>
                Min price
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                step="0.01"
                className={inputClass}
                value={form.minPrice}
                onChange={(event) => update("minPrice", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className={labelClass}>
                Max price
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                step="0.01"
                className={inputClass}
                value={form.maxPrice}
                onChange={(event) => update("maxPrice", event.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="submit" className={primaryButton} disabled={loading}>
            Apply filters
          </button>
          <button
            type="button"
            className={secondaryButton}
            onClick={handleClear}
            disabled={loading}
          >
            Clear
          </button>
        </div>
      </form>

      {loading ? <LoadingState label="Loading events…" /> : null}
      {!loading && error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void load(query);
          }}
        />
      ) : null}
      {!loading && !error && events.length === 0 ? (
        <EmptyState
          title="No events found"
          description="Try a different search or clear the filters."
        />
      ) : null}
      {!loading && !error && events.length > 0 ? (
        <>
          <p className="mb-4 text-sm text-slate-500">
            {events.length} {events.length === 1 ? "event" : "events"} found
          </p>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
