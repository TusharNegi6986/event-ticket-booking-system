import { Link } from "react-router-dom";

import { formatAmount, formatDateTime } from "../lib/format";
import type { Event } from "../types/api";
import { badgeClass, cardClass, primaryButton } from "./ui";

export function EventCard({ event }: { event: Event }) {
  const soldOut = event.available_seats === 0;

  return (
    <article className={`${cardClass} flex h-full flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {event.category}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            {event.name}
          </h2>
        </div>
        <span className={`${badgeClass} bg-slate-100 text-slate-600`}>
          {event.code}
        </span>
      </div>

      <p className="line-clamp-2 text-sm text-slate-600">
        {event.description ?? "No description provided."}
      </p>

      <dl className="space-y-1 text-sm text-slate-600">
        <div>
          <dt className="sr-only">Starts</dt>
          <dd>{formatDateTime(event.starts_at)}</dd>
        </div>
        <div>
          <dt className="sr-only">Venue</dt>
          <dd>{event.venue}</dd>
        </div>
      </dl>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
        <div>
          <p className="text-base font-semibold text-slate-900">
            {formatAmount(event.price)}
          </p>
          <p className="text-xs text-slate-500">
            {soldOut
              ? "Sold out"
              : `${event.available_seats} of ${event.total_seats} seats available`}
          </p>
        </div>
        <Link to={`/events/${event.id}`} className={primaryButton}>
          View event
        </Link>
      </div>
    </article>
  );
}
