import { NextResponse } from "next/server";
import { BodyTooLargeError, readLimitedBody } from "@/lib/read-limited-body";
import { takeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;
const RULE = { limit: 30, windowMs: 60_000 };
const MAX_FIELD = 200;

/** Keeps only the fields worth reading, each cut short, so a hostile report cannot flood the log. */
function summarize(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const report = (source["csp-report"] && typeof source["csp-report"] === "object" ? source["csp-report"] : source) as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = report[key];
      if (typeof value === "string" && value) return value.replace(/[\r\n]+/g, " ").slice(0, MAX_FIELD);
    }
    return "";
  };
  const directive = pick("effective-directive", "effectiveDirective", "violated-directive");
  if (!directive) return null;
  return { directive, blocked: pick("blocked-uri", "blockedURL"), page: pick("document-uri", "documentURL") };
}

/** Receives browser reports about what the report-only Content-Security-Policy would have blocked. */
export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!takeRateLimit(`csp-report:${forwarded}`, RULE).allowed) return new NextResponse(null, { status: 204 });

  try {
    const body = await readLimitedBody(request, MAX_BODY_BYTES);
    const parsed: unknown = JSON.parse(new TextDecoder().decode(body));
    // The Reporting API sends an array of reports; the older report-uri format sends one object.
    for (const item of (Array.isArray(parsed) ? parsed : [parsed]).slice(0, 5)) {
      const entry = summarize(Array.isArray(parsed) && item && typeof item === "object" ? (item as { body?: unknown }).body : item);
      if (entry) console.warn("[csp-report]", JSON.stringify(entry));
    }
  } catch (error) {
    if (!(error instanceof BodyTooLargeError) && !(error instanceof SyntaxError)) console.error("[csp-report] failed", error);
  }
  return new NextResponse(null, { status: 204 });
}
