import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../auth/AuthProvider";
import { ApiError, api } from "../lib/api";
import { regularUser } from "../test/fixtures";
import RegisterPage from "./RegisterPage";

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

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events" element={<div>events page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("RegisterPage", () => {
  it("registers the account and signs the new user in", async () => {
    vi.mocked(api.register).mockResolvedValue(regularUser);
    vi.mocked(api.login).mockResolvedValue({
      access_token: "token",
      token_type: "bearer",
    });
    vi.mocked(api.getMe).mockResolvedValue(regularUser);

    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByLabelText("Full name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("events page")).toBeInTheDocument();
    expect(api.register).toHaveBeenCalledWith({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "password123",
    });
    expect(api.login).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "password123",
    });
  });

  it("shows the server error when registration is rejected", async () => {
    vi.mocked(api.register).mockRejectedValue(
      new ApiError(409, "Email is already registered"),
    );

    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByLabelText("Full name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email is already registered",
    );
    expect(api.login).not.toHaveBeenCalled();
    expect(screen.queryByText("events page")).not.toBeInTheDocument();
  });
});
