import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../auth/AuthProvider";
import { authStorage } from "../lib/auth-storage";
import { ApiError, api } from "../lib/api";
import {
  makeBooking,
  makeEvent,
  regularUser,
} from "../test/fixtures";
import type { Booking, Event } from "../types/api";
import EventDetailPage from "./EventDetailPage";

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      register: vi.fn(),
      login: vi.fn(),
      getMe: vi.fn(),
      listEvents: vi.fn(),
      getEvent: vi.fn(),
      createEvent: vi.fn(),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      addSeats: vi.fn(),
      bookEvent: vi.fn(),
      listMyBookings: vi.fn(),
      cancelBooking: vi.fn(),
    },
  };
});

function renderDetail(event: Event) {
  return render(
    <MemoryRouter initialEntries={[`/events/${event.id}`]}>
      <AuthProvider>
        <Routes>
          <Route path="/events/:eventId" element={<EventDetailPage />} />
          <Route path="/login" element={<div>login page</div>} />
          <Route path="/bookings" element={<div>bookings page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function renderAuthenticatedDetail(event: Event) {
  authStorage.setToken("token");
  vi.mocked(api.getMe).mockResolvedValue(regularUser);
  renderDetail(event);
  expect(
    await screen.findByRole("heading", { name: event.name }),
  ).toBeInTheDocument();
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("EventDetailPage", () => {
  it("does not report success until the booking API confirms", async () => {
    const event = makeEvent();
    const booking = makeBooking();
    vi.mocked(api.getEvent).mockResolvedValue(event);
    let resolveBooking: (value: Booking) => void = () => {};
    vi.mocked(api.bookEvent).mockReturnValue(
      new Promise<Booking>((resolve) => {
        resolveBooking = resolve;
      }),
    );

    const user = userEvent.setup();
    await renderAuthenticatedDetail(event);

    await user.click(screen.getByRole("button", { name: "Book tickets" }));

    expect(screen.queryByText(/Booking confirmed/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Booking…" })).toBeDisabled();
    expect(api.bookEvent).toHaveBeenCalledWith(event.id, 1);

    await act(async () => {
      resolveBooking(booking);
    });

    expect(
      await screen.findByText(/Booking confirmed for 2 ticket/),
    ).toBeInTheDocument();
  });

  it("shows a booking API error without a success message", async () => {
    const event = makeEvent();
    vi.mocked(api.getEvent).mockResolvedValue(event);
    vi.mocked(api.bookEvent).mockRejectedValue(
      new ApiError(409, "Not enough seats available"),
    );

    const user = userEvent.setup();
    await renderAuthenticatedDetail(event);

    await user.click(screen.getByRole("button", { name: "Book tickets" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Not enough seats available",
    );
    expect(screen.queryByText(/Booking confirmed/)).not.toBeInTheDocument();
  });

  it("asks anonymous visitors to sign in instead of booking", async () => {
    const event = makeEvent();
    vi.mocked(api.getEvent).mockResolvedValue(event);

    renderDetail(event);

    expect(
      await screen.findByRole("heading", { name: event.name }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Sign in to book" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Book tickets" }),
    ).not.toBeInTheDocument();
    expect(api.getMe).not.toHaveBeenCalled();
  });

  it("rejects a non-positive ticket quantity before calling the API", async () => {
    const event = makeEvent();
    vi.mocked(api.getEvent).mockResolvedValue(event);

    const user = userEvent.setup();
    await renderAuthenticatedDetail(event);

    const quantity = screen.getByLabelText("Number of tickets");
    await user.clear(quantity);
    await user.type(quantity, "0");
    await user.click(screen.getByRole("button", { name: "Book tickets" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose a whole number of at least 1 ticket.",
    );
    expect(api.bookEvent).not.toHaveBeenCalled();
  });
});
