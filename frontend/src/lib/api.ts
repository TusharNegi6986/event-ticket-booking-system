import type {
  Booking,
  Event,
  EventCreatePayload,
  EventFilters,
  EventUpdatePayload,
  LoginPayload,
  RegisterPayload,
  TokenResponse,
  User,
} from "../types/api";
import { AUTH_EXPIRED_EVENT, authStorage } from "./auth-storage";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/+$/, "");

const FALLBACK_MESSAGES: Record<number, string> = {
  400: "The request could not be processed.",
  401: "Please sign in to continue.",
  403: "You do not have permission to do that.",
  404: "The requested resource was not found.",
  409: "The request conflicts with the current state. Refresh and try again.",
  422: "Please check the highlighted fields and try again.",
  500: "The server hit an error. Please try again.",
};

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type QueryValue = string | number | null | undefined;
type QueryParams = Record<string, QueryValue>;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  query?: QueryParams;
}

function buildUrl(path: string, query?: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text === "") continue;
    search.set(key, text);
  }
  const suffix = search.toString();
  return `${API_BASE_URL}${path}${suffix ? `?${suffix}` : ""}`;
}

function extractFieldErrors(detail: unknown): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  if (typeof detail === "string") {
    return { message: detail, fieldErrors: {} };
  }

  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    const messages: string[] = [];

    for (const item of detail) {
      if (typeof item !== "object" || item === null) continue;
      const record = item as { loc?: unknown; msg?: unknown };
      if (typeof record.msg !== "string") continue;
      messages.push(record.msg);
      if (Array.isArray(record.loc)) {
        const field = record.loc[record.loc.length - 1];
        if (typeof field === "string" && field !== "body") {
          fieldErrors[field] = record.msg;
        }
      }
    }

    return {
      message: messages[0] ?? "The request could not be validated.",
      fieldErrors,
    };
  }

  return { message: "", fieldErrors: {} };
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const token = authStorage.getToken();
  if (options.auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      0,
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && options.auth) {
      authStorage.clearToken();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    const detail =
      typeof data === "object" && data !== null && "detail" in data
        ? (data as { detail: unknown }).detail
        : undefined;
    const parsed = extractFieldErrors(detail);
    const message =
      parsed.message ||
      FALLBACK_MESSAGES[response.status] ||
      `Request failed with status ${response.status}.`;

    throw new ApiError(response.status, message, parsed.fieldErrors);
  }

  return data as T;
}

export const api = {
  register(payload: RegisterPayload): Promise<User> {
    return request<User>("/api/auth/register", {
      method: "POST",
      body: payload,
    });
  },

  login(payload: LoginPayload): Promise<TokenResponse> {
    return request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: payload,
    });
  },

  getMe(): Promise<User> {
    return request<User>("/api/auth/me", { auth: true });
  },

  listEvents(filters: EventFilters = {}): Promise<Event[]> {
    return request<Event[]>("/api/events", {
      query: filters as QueryParams,
    });
  },

  getEvent(eventId: string): Promise<Event> {
    return request<Event>(`/api/events/${eventId}`);
  },

  createEvent(payload: EventCreatePayload): Promise<Event> {
    return request<Event>("/api/events", {
      method: "POST",
      body: payload,
      auth: true,
    });
  },

  updateEvent(eventId: string, payload: EventUpdatePayload): Promise<Event> {
    return request<Event>(`/api/events/${eventId}`, {
      method: "PATCH",
      body: payload,
      auth: true,
    });
  },

  deleteEvent(eventId: string): Promise<void> {
    return request<void>(`/api/events/${eventId}`, {
      method: "DELETE",
      auth: true,
    });
  },

  addSeats(eventId: string, seats: number): Promise<Event> {
    return request<Event>(`/api/events/${eventId}/seats`, {
      method: "POST",
      body: { seats },
      auth: true,
    });
  },

  bookEvent(eventId: string, ticketQuantity: number): Promise<Booking> {
    return request<Booking>(`/api/events/${eventId}/book`, {
      method: "POST",
      body: { ticket_quantity: ticketQuantity },
      auth: true,
    });
  },

  listMyBookings(): Promise<Booking[]> {
    return request<Booking[]>("/api/bookings/me", { auth: true });
  },

  cancelBooking(bookingId: string): Promise<Booking> {
    return request<Booking>(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
      auth: true,
    });
  },
};
