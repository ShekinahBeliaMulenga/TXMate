import { requestContextFrom } from "@/lib/admin/request-context";
import { takeRateLimit } from "@/lib/rate-limit";

const WINDOW_MS = 10 * 60_000;
const PER_ADDRESS_LIMIT = 30;
const OVERALL_LIMIT = 600;

/**
 * Throttles the public verify page, which anyone can open without signing in. A code is 59 bits, so guessing is hopeless;
 * this keeps the lookups from being used to load the database. The per-address count uses the forwarded address, which a
 * determined caller can vary, so the overall limit is the backstop that protects the service itself.
 */
export function verifyLookupAllowed(headers: Pick<Headers, "get">, now: number = Date.now()): boolean {
  const address = requestContextFrom(headers).ipAddress ?? "unknown";
  const overall = takeRateLimit("verify-certificate:all", { limit: OVERALL_LIMIT, windowMs: WINDOW_MS }, now);
  if (!overall.allowed) return false;
  return takeRateLimit(`verify-certificate:${address}`, { limit: PER_ADDRESS_LIMIT, windowMs: WINDOW_MS }, now).allowed;
}
