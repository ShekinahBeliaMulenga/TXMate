import { beforeEach, describe, expect, test } from "bun:test";
import { resetExclusiveLocksForTests, runExclusive } from "@/lib/cron-run";

const OPTIONS = { responseTimeoutMs: 200, staleAfterMs: 1_000 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("runExclusive", () => {
  beforeEach(resetExclusiveLocksForTests);

  test("returns the job's value", async () => {
    expect(await runExclusive("a", async () => 7, OPTIONS)).toEqual({ status: "done", value: 7 });
  });

  test("refuses a second run while the first is going, then allows one after it ends", async () => {
    let release!: () => void;
    const first = runExclusive("a", () => new Promise<string>((r) => { release = () => r("x"); }), { ...OPTIONS, responseTimeoutMs: 5_000 });
    await sleep(10);
    expect(await runExclusive("a", async () => "y", OPTIONS)).toEqual({ status: "already_running" });
    release();
    expect(await first).toEqual({ status: "done", value: "x" });
    expect(await runExclusive("a", async () => "z", OPTIONS)).toEqual({ status: "done", value: "z" });
  });

  test("different job names do not block each other", async () => {
    let release!: () => void;
    const first = runExclusive("a", () => new Promise<void>((r) => { release = r; }), { ...OPTIONS, responseTimeoutMs: 5_000 });
    await sleep(10);
    expect(await runExclusive("b", async () => 1, OPTIONS)).toEqual({ status: "done", value: 1 });
    release();
    await first;
  });

  test("answers timed_out but keeps the lock until the job finishes", async () => {
    let release!: () => void;
    const result = await runExclusive("a", () => new Promise<void>((r) => { release = r; }), OPTIONS);
    expect(result).toEqual({ status: "timed_out" });
    expect(await runExclusive("a", async () => 1, OPTIONS)).toEqual({ status: "already_running" });
    release();
    await sleep(10);
    expect(await runExclusive("a", async () => 2, OPTIONS)).toEqual({ status: "done", value: 2 });
  });

  test("a failing job rejects to the caller and frees the lock", async () => {
    await expect(runExclusive("a", async () => { throw new Error("boom"); }, OPTIONS)).rejects.toThrow("boom");
    expect(await runExclusive("a", async () => 3, OPTIONS)).toEqual({ status: "done", value: 3 });
  });

  test("a failure after the time limit is logged, not thrown", async () => {
    let fail!: (e: Error) => void;
    const result = await runExclusive("a", () => new Promise<void>((_, rej) => { fail = rej; }), OPTIONS);
    expect(result).toEqual({ status: "timed_out" });
    fail(new Error("late"));
    await sleep(10);
    expect(await runExclusive("a", async () => 4, OPTIONS)).toEqual({ status: "done", value: 4 });
  });

  test("a stale lock is ignored and the old run cannot free the new lock", async () => {
    let clock = 0;
    const opts = { responseTimeoutMs: 5_000, staleAfterMs: 1_000, now: () => clock };
    let releaseOld!: () => void;
    const old = runExclusive("a", () => new Promise<string>((r) => { releaseOld = () => r("old"); }), opts);
    await sleep(10);
    clock = 2_000;
    let releaseNew!: () => void;
    const fresh = runExclusive("a", () => new Promise<string>((r) => { releaseNew = () => r("new"); }), opts);
    await sleep(10);
    releaseOld();
    expect(await old).toEqual({ status: "done", value: "old" });
    // The new run still holds the lock.
    expect(await runExclusive("a", async () => "x", opts)).toEqual({ status: "already_running" });
    releaseNew();
    expect(await fresh).toEqual({ status: "done", value: "new" });
  });
});
