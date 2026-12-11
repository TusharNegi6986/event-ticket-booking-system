import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { regularUser } from "../test/fixtures";
import { AUTH_EXPIRED_EVENT, authStorage } from "./auth-storage";
import { ApiError, api } from "./api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api client", () => {
  it("attaches the stored bearer token to authenticated requests", async () => {
    fetchMock.mockResolvedValue(jsonResponse(regularUser));
    authStorage.setToken("test-token");

    await api.getMe();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/auth/me");
    expect(new Headers(init?.headers as HeadersInit).get("Authorization")).toBe(
      "Bearer test-token",
    );
  });

  it("serializes only non-empty filters into the query string", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));

    await api.listEvents({
      name: "Jazz",
      venue: "",
      min_price: "10",
      max_price: undefined,
    });

    const parsed = new URL(fetchMock.mock.calls[0][0] as string);
    expect(parsed.pathname).toBe("/api/events");
    expect(parsed.searchParams.get("name")).toBe("Jazz");
    expect(parsed.searchParams.get("min_price")).toBe("10");
    expect(parsed.searchParams.get("venue")).toBeNull();
    expect(parsed.searchParams.get("max_price")).toBeNull();
  });

  it("turns FastAPI validation errors into field errors", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          detail: [
            {
              loc: ["body", "price"],
              msg: "Input should be greater than or equal to 0",
            },
          ],
        },
        422,
      ),
    );

    const error = await api
      .createEvent({
        code: "NEW-EVENT",
        name: "New Event",
        description: null,
        venue: "Hall",
        category: "Music",
        starts_at: "2027-06-01T18:00:00+00:00",
        ends_at: "2027-06-01T20:00:00+00:00",
        price: "-1",
        total_seats: 10,
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(422);
      expect(error.message).toBe(
        "Input should be greater than or equal to 0",
      );
      expect(error.fieldErrors.price).toBe(
        "Input should be greater than or equal to 0",
      );
    }
  });

  it("clears the token and signals expiry on an authenticated 401", async () => {
    authStorage.setToken("expired-token");
    const expiredListener = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, expiredListener);
    fetchMock.mockResolvedValue(
      jsonResponse({ detail: "Could not validate credentials" }, 401),
    );

    await expect(api.getMe()).rejects.toMatchObject({
      status: 401,
      message: "Could not validate credentials",
    });

    expect(authStorage.getToken()).toBeNull();
    expect(expiredListener).toHaveBeenCalledTimes(1);
    window.removeEventListener(AUTH_EXPIRED_EVENT, expiredListener);
  });

  it("reports a network failure as status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(api.listEvents()).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining("Unable to reach the server"),
    });
  });

  it("sends login credentials without an authorization header", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ access_token: "token", token_type: "bearer" }),
    );

    await api.login({ email: "ada@example.com", password: "password123" });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBeNull();
    expect(init.body).toBe(
      JSON.stringify({ email: "ada@example.com", password: "password123" }),
    );
  });
});
