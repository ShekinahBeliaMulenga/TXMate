/**
 * Shared pieces for calling the app's own API from the browser: a typed error that carries the HTTP status, plain
 * messages for the usual failures, and a JSON request helper that never crashes on a non-JSON reply.
 */

export const SESSION_EXPIRED = "Your session has expired. Log in again to continue.";
export const NETWORK_ERROR = "Network problem. Check your connection and try again.";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}
export const isAbort = (cause: unknown) => cause instanceof Error && cause.name === "AbortError";
export const isAuthError = (cause: unknown) => cause instanceof ApiError && cause.status === 401;
export const errorMessage = (cause: unknown, fallback: string) => (cause instanceof TypeError ? NETWORK_ERROR : cause instanceof Error && cause.message ? cause.message : fallback);

/** JSON request helper: parses safely (a non-JSON error page never crashes) and throws an ApiError carrying the status. */
export async function requestJson<T extends { error?: string }>(url: string, fallback: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init, headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}) } });
  const body = ((await response.json().catch((cause) => { if (isAbort(cause)) throw cause; return {}; })) ?? {}) as T;
  if (!response.ok) throw new ApiError(response.status === 401 ? SESSION_EXPIRED : body.error || fallback, response.status);
  return body;
}
