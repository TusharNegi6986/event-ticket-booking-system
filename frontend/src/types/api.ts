export type UserRole = "USER" | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: "bearer";
}

export interface Event {
  id: string;
  code: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  starts_at: string;
  ends_at: string;
  price: string;
  total_seats: number;
  available_seats: number;
  created_at: string;
}

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  start_from?: string;
  start_to?: string;
  min_price?: string;
  max_price?: string;
}

export interface EventCreatePayload {
  code: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  starts_at: string;
  ends_at: string;
  price: string;
  total_seats: number;
}

export type EventUpdatePayload = Partial<
  Omit<EventCreatePayload, "code" | "total_seats">
>;

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export interface Booking {
  id: string;
  user_id: string;
  event_id: string;
  ticket_quantity: number;
  total_price: string;
  status: BookingStatus;
  created_at: string;
  cancelled_at: string | null;
}
