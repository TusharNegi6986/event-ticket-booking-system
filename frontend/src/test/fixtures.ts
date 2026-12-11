import type { Booking, Event, User } from "../types/api";

export const regularUser: User = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Ada Lovelace",
  email: "ada@example.com",
  role: "USER",
  created_at: "2026-12-01T10:00:00+00:00",
};

export const adminUser: User = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Grace Hopper",
  email: "admin@example.com",
  role: "ADMIN",
  created_at: "2026-11-01T10:00:00+00:00",
};

export function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    code: "JAZZ-2027",
    name: "Jazz Night",
    description: "An evening of live jazz.",
    venue: "Town Hall",
    category: "Music",
    starts_at: "2027-06-01T18:00:00+00:00",
    ends_at: "2027-06-01T21:00:00+00:00",
    price: "250.00",
    total_seats: 100,
    available_seats: 40,
    created_at: "2026-12-01T10:00:00+00:00",
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    user_id: regularUser.id,
    event_id: "33333333-3333-4333-8333-333333333333",
    ticket_quantity: 2,
    total_price: "500.00",
    status: "CONFIRMED",
    created_at: "2026-12-05T12:00:00+00:00",
    cancelled_at: null,
    ...overrides,
  };
}
