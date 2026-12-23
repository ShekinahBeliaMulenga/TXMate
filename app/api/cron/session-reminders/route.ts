import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runExclusive } from "@/lib/cron-run";
import { runScheduledJobs } from "@/lib/scheduled-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const JOB = "session-reminders";
/** The scheduler stops starting new reminders after this long. The rest wait for the next run. */
const WORK_BUDGET_MS = 20_000;
/** The caller gets an answer by this time even if the job is still going. External schedulers usually give up at 30 s. */
const RESPONSE_TIMEOUT_MS = 25_000;
/** A run still "in progress" after this long is treated as hung and no longer blocks new runs. */
const STALE_AFTER_MS = 5 * 60_000;

/** Compares the Authorization header with the secret in constant time (both are hashed first so their lengths match). */
function hasValidSecret(authorization: string | null, secret: string): boolean {
  const given = createHash("sha256").update(authorization ?? "").digest();
  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error("CRON_SECRET is not configured.");
    return NextResponse.json(
      { error: "Scheduler is not configured." },
      { status: 503 },
    );
  }

  if (!hasValidSecret(request.headers.get("authorization"), secret)) {
    console.warn(`[cron] ${JOB}: rejected a request with missing or wrong credentials`);
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const startedAt = Date.now();
  try {
    const outcome = await runExclusive(
      JOB,
      () => runScheduledJobs(new Date(), { deadlineAt: Date.now() + WORK_BUDGET_MS }),
      { responseTimeoutMs: RESPONSE_TIMEOUT_MS, staleAfterMs: STALE_AFTER_MS },
    );

    // 202 (not an error status) for the two "not run to completion" cases, so a scheduler does not count them as failures.
    if (outcome.status === "already_running") {
      console.warn(`[cron] ${JOB}: skipped, the previous run is still going`);
      return NextResponse.json({ ok: true, status: "skipped", reason: "already_running" }, { status: 202 });
    }
    if (outcome.status === "timed_out") {
      console.warn(`[cron] ${JOB}: still running after ${RESPONSE_TIMEOUT_MS} ms; it will finish in the background`);
      return NextResponse.json({ ok: true, status: "running" }, { status: 202 });
    }

    const result = outcome.value;
    console.info(
      `[cron] ${JOB}: done in ${Date.now() - startedAt} ms, checked ${result.checked}, sent ${result.remindersSent}, skipped ${result.skipped}, failed ${result.failed}, deferred ${result.deferred}`,
    );
    if (result.deferred > 0) console.warn(`[cron] ${JOB}: ${result.deferred} reminder(s) left for the next run because the time budget ran out`);
    return NextResponse.json(result);
  } catch {
    // The reasons are already logged; a retry is safe because each action is claimed in the database.
    console.error(`[cron] ${JOB}: failed after ${Date.now() - startedAt} ms`);
    return NextResponse.json({ error: "Unable to process session reminders." }, { status: 500 });
  }
}
