/**
 * Runs a scheduled job so two calls never overlap, and so the caller gets an answer within a fixed time even
 * when the job is slow. Nothing is stored: the lock lives in this server process, which is how TXMate runs
 * (one instance). If you ever run several instances, each has its own lock; the work itself stays safe because
 * every reminder and prompt is claimed with a conditional database update.
 */

export type ExclusiveResult<T> =
  | { status: "done"; value: T }
  /** Another run of the same job is still going. Nothing was started. */
  | { status: "already_running" }
  /** The job is still going after the response time limit. It keeps running and holds the lock until it ends. */
  | { status: "timed_out" };

export type ExclusiveOptions = {
  /** How long to wait for the job before answering the caller. */
  responseTimeoutMs: number;
  /** A lock older than this is ignored, so a run that hangs forever cannot block the scheduler for good. */
  staleAfterMs: number;
  /** Replaceable clock, for tests. */
  now?: () => number;
};

type Lock = { startedAt: number };
const locks = new Map<string, Lock>();

export async function runExclusive<T>(
  name: string,
  job: () => Promise<T>,
  options: ExclusiveOptions,
): Promise<ExclusiveResult<T>> {
  const now = options.now ?? Date.now;
  const held = locks.get(name);
  if (held && now() - held.startedAt < options.staleAfterMs) return { status: "already_running" };

  const lock: Lock = { startedAt: now() };
  locks.set(name, lock);

  // Only the run that owns the lock may release it, so a run that was taken over after going stale cannot free its successor's lock.
  const run = Promise.resolve()
    .then(job)
    .finally(() => {
      if (locks.get(name) === lock) locks.delete(name);
    });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), options.responseTimeoutMs);
  });

  try {
    const outcome = await Promise.race([run.then((value) => ({ value })), timeout]);
    if (outcome === "timeout") {
      // Nobody is waiting for this run any more, but a failure must still be logged and must not go unhandled.
      run.catch((error) => console.error(`[cron] ${name} failed after the response time limit:`, error));
      return { status: "timed_out" };
    }
    return { status: "done", value: outcome.value };
  } finally {
    clearTimeout(timer);
  }
}

/** Test helper: forgets all locks. */
export function resetExclusiveLocksForTests(): void {
  locks.clear();
}
