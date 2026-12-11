import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../auth/AuthProvider";
import { ApiError, api } from "../lib/api";
import { regularUser } from "../test/fixtures";
import LoginPage from "./LoginPage";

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

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/events" element={<div>events page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("LoginPage", () => {
  it("signs in, loads the user, and navigates to the events page", async () => {
    vi.mocked(api.login).mockResolvedValue({
      access_token: "token",
      token_type: "bearer",
    });
    vi.mocked(api.getMe).mockResolvedValue(regularUser);

    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("events page")).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "password123",
    });
    expect(api.getMe).toHaveBeenCalledTimes(1);
  });

  it("shows the API error and stays on the page when login fails", async () => {
    vi.mocked(api.login).mockRejectedValue(
      new ApiError(401, "Invalid email or password"),
    );

    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password",
    );
    expect(screen.queryByText("events page")).not.toBeInTheDocument();
  });
});
