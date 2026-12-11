export const TOKEN_STORAGE_KEY = "event-ticket-booking.access-token";
export const AUTH_EXPIRED_EVENT = "event-ticket-booking:auth-expired";

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const authStorage = {
  getToken(): string | null {
    return safeStorage()?.getItem(TOKEN_STORAGE_KEY) ?? null;
  },
  setToken(token: string): void {
    safeStorage()?.setItem(TOKEN_STORAGE_KEY, token);
  },
  clearToken(): void {
    safeStorage()?.removeItem(TOKEN_STORAGE_KEY);
  },
};
