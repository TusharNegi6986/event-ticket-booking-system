import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../lib/api";
import { makeEvent } from "../test/fixtures";
import EventsPage from "./EventsPage";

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

function renderEvents() {
  return render(
    <MemoryRouter>
      <EventsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("EventsPage", () => {
  it("loads events and sends the search filter to the API", async () => {
    vi.mocked(api.listEvents).mockResolvedValue([
      makeEvent({ name: "Jazz Night" }),
    ]);

    const user = userEvent.setup();
    renderEvents();

    expect(await screen.findByText("Jazz Night")).toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledWith({});

    await user.type(screen.getByLabelText("Search by name"), "Jazz");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() =>
      expect(api.listEvents).toHaveBeenLastCalledWith({ name: "Jazz" }),
    );
  });

  it("renders the empty state when no events match", async () => {
    vi.mocked(api.listEvents).mockResolvedValue([]);

    renderEvents();

    expect(await screen.findByText("No events found")).toBeInTheDocument();
  });
});
