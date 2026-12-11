import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AuthProvider } from "../auth/AuthProvider";
import { ProtectedRoute } from "./ProtectedRoute";

describe("ProtectedRoute", () => {
  it("redirects anonymous visitors to the login page", async () => {
    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/bookings"
              element={
                <ProtectedRoute>
                  <div>private bookings</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(screen.queryByText("private bookings")).not.toBeInTheDocument();
  });
});
