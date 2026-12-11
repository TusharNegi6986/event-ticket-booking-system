import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../auth/AuthProvider";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { authStorage } from "../lib/auth-storage";
import { api } from "../lib/api";
import {
  adminUser,
  makeEvent,
  regularUser,
} from "../test/fixtures";
import AdminPage from "./AdminPage";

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

function renderAdmin() {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthProvider>
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="/events" element={<div>events page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AdminPage", () => {
  it("creates an event with a typed payload", async () => {
    authStorage.setToken("admin-token");
    vi.mocked(api.getMe).mockResolvedValue(adminUser);
    vi.mocked(api.listEvents).mockResolvedValue([]);
    vi.mocked(api.createEvent).mockResolvedValue(
      makeEvent({ id: "new-event", code: "NEW-EVENT", name: "New Event" }),
    );

    const user = userEvent.setup();
    renderAdmin();
    expect(await screen.findByText("No upcoming events")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Event code"), "new-event");
    await user.type(screen.getByLabelText("Name"), "New Event");
    await user.type(screen.getByLabelText("Venue"), "Grand Hall");
    await user.type(screen.getByLabelText("Category"), "Music");
    fireEvent.change(screen.getByLabelText("Starts at"), {
      target: { value: "2027-06-01T18:00" },
    });
    fireEvent.change(screen.getByLabelText("Ends at"), {
      target: { value: "2027-06-01T20:00" },
    });
    await user.type(screen.getByLabelText("Ticket price"), "100.00");
    await user.type(screen.getByLabelText("Total seats"), "50");

    await user.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() =>
      expect(api.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "NEW-EVENT",
          name: "New Event",
          venue: "Grand Hall",
          category: "Music",
          price: "100.00",
          total_seats: 50,
        }),
      ),
    );
    expect(await screen.findByText("Event created.")).toBeInTheDocument();
  });

  it("adds seats to an existing event", async () => {
    const event = makeEvent();
    authStorage.setToken("admin-token");
    vi.mocked(api.getMe).mockResolvedValue(adminUser);
    vi.mocked(api.listEvents).mockResolvedValue([event]);
    vi.mocked(api.addSeats).mockResolvedValue({
      ...event,
      total_seats: event.total_seats + 10,
      available_seats: event.available_seats + 10,
    });

    const user = userEvent.setup();
    renderAdmin();
    expect(await screen.findByText(event.name)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add seats" }));

    expect(api.addSeats).toHaveBeenCalledWith(event.id, 10);
    expect(
      await screen.findByText(`Added 10 seat(s) to ${event.name}.`),
    ).toBeInTheDocument();
  });

  it("denies the admin page to a regular user without calling the API", async () => {
    authStorage.setToken("user-token");
    vi.mocked(api.getMe).mockResolvedValue(regularUser);

    renderAdmin();

    expect(await screen.findByText("Admin access required")).toBeInTheDocument();
    expect(api.listEvents).not.toHaveBeenCalled();
  });
});
