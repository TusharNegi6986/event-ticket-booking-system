const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const amountFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatDateTime(value: string): string {
  return dateTimeFormatter.format(new Date(value));
}

export function formatDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

export function formatEventDates(startsAt: string, endsAt: string): string {
  return `${formatDateTime(startsAt)} – ${formatDateTime(endsAt)}`;
}

export function formatAmount(value: string | number): string {
  return amountFormatter.format(Number(value));
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function toDateTimeLocalValue(isoValue: string): string {
  const date = new Date(isoValue);
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join("T");
}

export function toIsoFromDateTimeLocal(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString();
}

export function dateInputToIsoStart(value: string): string {
  return new Date(`${value}T00:00:00`).toISOString();
}

export function dateInputToIsoEnd(value: string): string {
  return new Date(`${value}T23:59:59.999`).toISOString();
}

export function hasStarted(startsAt: string, now: number = Date.now()): boolean {
  return new Date(startsAt).getTime() <= now;
}
