import { describe, expect, test } from "bun:test";
import { MAX_LIFETIME_NUDGES, canNudge, markSheksOpened, muteNudges, readNudgeState, recordNudgeShown, type KeyValueStorage } from "@/lib/help/nudge-state";

function memory(): KeyValueStorage {
  const data = new Map<string, string>();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

describe("Sheks nudge rules", () => {
  test("a new person may be nudged", () => {
    expect(canNudge(memory(), memory())).toBe(true);
  });

  test("only once per visit", () => {
    const local = memory();
    const visit = memory();
    recordNudgeShown(local, visit);
    expect(canNudge(local, visit)).toBe(false);
    expect(canNudge(local, memory())).toBe(true);
  });

  test("never more than the lifetime limit", () => {
    const local = memory();
    for (let index = 0; index < MAX_LIFETIME_NUDGES; index += 1) recordNudgeShown(local, memory());
    expect(readNudgeState(local).shown).toBe(MAX_LIFETIME_NUDGES);
    expect(canNudge(local, memory())).toBe(false);
  });

  test("stops after the person mutes it or opens Sheks", () => {
    const muted = memory();
    muteNudges(muted);
    expect(canNudge(muted, memory())).toBe(false);
    const opened = memory();
    markSheksOpened(opened);
    expect(canNudge(opened, memory())).toBe(false);
  });

  test("keeps earlier choices when another one is saved", () => {
    const local = memory();
    recordNudgeShown(local, memory());
    muteNudges(local);
    expect(readNudgeState(local)).toEqual({ muted: true, opened: false, shown: 1 });
  });

  test("survives unreadable or missing storage", () => {
    const broken: KeyValueStorage = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(canNudge(broken, broken)).toBe(true);
    expect(() => recordNudgeShown(broken, broken)).not.toThrow();
    expect(canNudge(null, null)).toBe(true);
    expect(readNudgeState(memory())).toEqual({ muted: false, opened: false, shown: 0 });
  });

  test("ignores corrupt saved data", () => {
    const local = memory();
    local.setItem("txmate-sheks", "{not json");
    expect(readNudgeState(local)).toEqual({ muted: false, opened: false, shown: 0 });
  });
});
