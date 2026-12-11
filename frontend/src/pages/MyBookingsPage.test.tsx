import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authStorage } from "../lib/auth-storage";
import { ApiError, api } from "../lib/api";
import { makeBooking, makeEvent, regularUser } from "../test/fixtures";
import MyBookingsPage from "./MyBookingsPage";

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

function renderBookings() {
  authStorage.setToken("token");
  vi.mocked(api.getMe).mockResolvedValue(regularUser);
  return render(
    <MemoryRouter initialEntries={["/bookings"]}>
      <MyBookingsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MyBookingsPage", () => {
  it("cancels a confirmed booking after explicit confirmation", async () => {
    const event = makeEvent();
    const booking = makeBooking({ event_id: event.id });
    vi.mocked(api.listMyBookings).mockResolvedValue([booking]);
    vi.mocked(api.getEvent).mockResolvedValue(event);
    vi.mocked(api.cancelBooking).mockResolvedValue({
      ...booking,
      status: "CANCELLED",
      cancelled_at: "2026-12-06T09:00:00+00:00",
    });

    const user = userEvent.setup();
    renderBookings();

    expect(await screen.findByText(event.name)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));

    expect(api.cancelBooking).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    expect(
      await screen.findByText(
        "Booking cancelled. Your seats have been released.",
      ),
    ).toBeInTheDocument();
    expect(api.cancelBooking).toHaveBeenCalledWith(booking.id);
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel booking" }),
    ).not.toBeInTheDocument();
  });

  it("shows the server error when cancellation is rejected", async () => {
    const event = makeEvent();
    const booking = makeBooking({ event_id: event.id });
    vi.mocked(api.listMyBookings).mockResolvedValue([booking]);
    vi.mocked(api.getEvent).mockResolvedValue(event);
    vi.mocked(api.cancelBooking).mockRejectedValue(
      new ApiError(409, "Event has already started"),
    );

    const user = userEvent.setup();
    renderBookings();

    expect(await screen.findByText(event.name)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    await user.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Event has already started",
    );
  });

  it("shows the empty state when there are no bookings", async () => {
    vi.mocked(api.listMyBookings).mockResolvedValue([]);

    renderBookings();

    expect(await screen.findByText("No bookings yet")).toBeInTheDocument();
  });
});
