import { describe, expect, test } from "bun:test";
import {
  arrangementsAt,
  defaultBookingFormat,
  firstProblemSlot,
  formatChangeProblem,
  parseFormatInput,
  formatAllowed,
  judgeSlot,
  loadArrangements,
  seatLimit,
  type Arrangement,
} from "../lib/group-capacity";

const D = (iso: string) => new Date(iso);
const SAT = (date: string) => D(`${date}T08:00:00.000Z`); // 10:00 in Africa/Lusaka

describe("formats", () => {
  test("which booking an offering accepts", () => {
    expect(formatAllowed("ONE_ON_ONE", "ONE_ON_ONE")).toBe(true);
    expect(formatAllowed("ONE_ON_ONE", "GROUP")).toBe(false);
    expect(formatAllowed("GROUP", "ONE_ON_ONE")).toBe(false);
    expect(formatAllowed("BOTH", "GROUP")).toBe(true);
    expect(formatAllowed("BOTH", "ONE_ON_ONE")).toBe(true);
  });
  test("default booking and seat limit", () => {
    expect(defaultBookingFormat("GROUP")).toBe("GROUP");
    expect(defaultBookingFormat("BOTH")).toBe("ONE_ON_ONE");
    expect(seatLimit({ sessionFormat: "BOTH", groupCapacity: 6 }, "ONE_ON_ONE")).toBe(1);
    expect(seatLimit({ sessionFormat: "BOTH", groupCapacity: 6 }, "GROUP")).toBe(6);
  });
});

describe("judging one slot", () => {
  const g = { format: "GROUP" as const };
  const o = { format: "ONE_ON_ONE" as const };
  test("an empty slot takes anyone", () => {
    expect(judgeSlot({ requested: "ONE_ON_ONE", limit: 1, occupants: [] })).toBe("ok");
    expect(judgeSlot({ requested: "GROUP", limit: 6, occupants: [] })).toBe("ok");
  });
  test("a group fills up to its limit and then is full", () => {
    expect(judgeSlot({ requested: "GROUP", limit: 3, occupants: [g, g] })).toBe("ok");
    expect(judgeSlot({ requested: "GROUP", limit: 3, occupants: [g, g, g] })).toBe("full");
  });
  test("one-on-one needs the slot to itself, and nobody joins one-on-one", () => {
    expect(judgeSlot({ requested: "ONE_ON_ONE", limit: 1, occupants: [g] })).toBe("taken");
    expect(judgeSlot({ requested: "ONE_ON_ONE", limit: 1, occupants: [o] })).toBe("taken");
    expect(judgeSlot({ requested: "GROUP", limit: 6, occupants: [o] })).toBe("taken");
  });
});

describe("who holds a seat on a date", () => {
  const weekly = (id: string, anchor: Date, endsAt: Date, sessions: Arrangement["sessions"] = []): Arrangement => ({
    id,
    format: "GROUP",
    sessions,
    plan: { anchorStart: anchor, everyWeeks: 1, weekday: "SATURDAY", localStartMinute: 600, timezone: "Africa/Lusaka", endsAt },
  });
  const oneTime = (id: string, start: Date, status = "SCHEDULED"): Arrangement => ({
    id,
    format: "GROUP",
    plan: null,
    sessions: [{ scheduledStart: start, occurrenceSlotStart: start, status }],
  });

  test("a recurring booking holds its seat on every date of the series, even dates with no session yet", () => {
    const a = weekly("a", SAT("2027-01-09"), D("2027-03-01T00:00:00Z"));
    for (const date of ["2027-01-09", "2027-01-16", "2027-02-27"]) expect(arrangementsAt([a], SAT(date), 60)).toHaveLength(1);
    expect(arrangementsAt([a], SAT("2027-03-06"), 60)).toHaveLength(0); // after the series ends
    expect(arrangementsAt([a], D("2027-01-16T09:00:00.000Z"), 60)).toHaveLength(0); // a different time of day
  });
  test("a cancelled date frees the seat for that date only", () => {
    const a = weekly("a", SAT("2027-01-09"), D("2027-03-01T00:00:00Z"), [
      { scheduledStart: SAT("2027-01-16"), occurrenceSlotStart: SAT("2027-01-16"), status: "CANCELLED" },
    ]);
    expect(arrangementsAt([a], SAT("2027-01-16"), 60)).toHaveLength(0);
    expect(arrangementsAt([a], SAT("2027-01-23"), 60)).toHaveLength(1);
  });
  test("a date moved elsewhere frees its old time and holds the new one", () => {
    const moved = D("2027-01-17T08:00:00.000Z");
    const a = weekly("a", SAT("2027-01-09"), D("2027-03-01T00:00:00Z"), [
      { scheduledStart: moved, occurrenceSlotStart: SAT("2027-01-16"), status: "SCHEDULED" },
    ]);
    expect(arrangementsAt([a], SAT("2027-01-16"), 60)).toHaveLength(0);
    expect(arrangementsAt([a], moved, 60)).toHaveLength(1);
  });
  test("a one-time booking holds only its own session, and not once cancelled", () => {
    expect(arrangementsAt([oneTime("o", SAT("2027-01-09"))], SAT("2027-01-09"), 60)).toHaveLength(1);
    expect(arrangementsAt([oneTime("o", SAT("2027-01-09"))], SAT("2027-01-16"), 60)).toHaveLength(0);
    expect(arrangementsAt([oneTime("o", SAT("2027-01-09"), "CANCELLED")], SAT("2027-01-09"), 60)).toHaveLength(0);
  });
  test("a schedule that cannot be read still holds the seat", () => {
    const broken: Arrangement = { id: "b", format: "GROUP", sessions: [], plan: { anchorStart: SAT("2027-01-09"), everyWeeks: 7, weekday: "SATURDAY", localStartMinute: 600, timezone: "Africa/Lusaka", endsAt: null } };
    expect(arrangementsAt([broken], SAT("2027-01-16"), 60)).toHaveLength(1);
  });
});

describe("the whole series is checked", () => {
  const base = (id: string, end: string): Arrangement => ({
    id,
    format: "GROUP",
    sessions: [],
    plan: { anchorStart: SAT("2027-01-09"), everyWeeks: 1, weekday: "SATURDAY", localStartMinute: 600, timezone: "Africa/Lusaka", endsAt: D(`${end}T00:00:00Z`) },
  });
  const starts = ["2027-01-09", "2027-01-16", "2027-01-23", "2027-01-30"].map(SAT);

  test("one full date anywhere in the series blocks joining the whole series", () => {
    // Two students only attend the first two weeks (seats: 2 of 2), so week 1 and 2 are full but weeks 3 and 4 are free.
    const arrangements = [base("a", "2027-01-17"), base("b", "2027-01-17")];
    const problem = firstProblemSlot({ starts, durationMinutes: 60, requested: "GROUP", limit: 2, arrangements });
    expect(problem?.verdict).toBe("full");
    expect(problem?.start.toISOString()).toBe(SAT("2027-01-09").toISOString());
    // Joining only from week 3 on is fine.
    expect(firstProblemSlot({ starts: starts.slice(2), durationMinutes: 60, requested: "GROUP", limit: 2, arrangements })).toBeNull();
  });
  test("a late full date is found even when the first dates are free", () => {
    const arrangements = [base("a", "2027-01-31"), base("b", "2027-01-31")];
    const only = arrangements.map((a) => ({ ...a, plan: { ...a.plan!, anchorStart: SAT("2027-01-23") } }));
    const problem = firstProblemSlot({ starts, durationMinutes: 60, requested: "GROUP", limit: 2, arrangements: only });
    expect(problem?.start.toISOString()).toBe(SAT("2027-01-23").toISOString());
  });
  test("recurring one-on-one blocks that time every week", () => {
    const oneOnOne = { ...base("a", "2027-03-01"), format: "ONE_ON_ONE" as const };
    expect(firstProblemSlot({ starts, durationMinutes: 60, requested: "GROUP", limit: 6, arrangements: [oneOnOne] })?.verdict).toBe("taken");
  });
});

describe("loading bookings", () => {
  test("asks only for accepted, live bookings of the offering and passes the exclusion", async () => {
    let seen: { where?: Record<string, unknown> } = {};
    const db = { mateRequest: { findMany: async (args: { where: Record<string, unknown> }) => { seen = args; return []; } } } as never;
    expect(await loadArrangements(db, { offeringId: "o1", starts: [], durationMinutes: 60 })).toEqual([]);
    await loadArrangements(db, { offeringId: "o1", starts: [SAT("2027-01-09")], durationMinutes: 60, excludeRequestId: "r9" });
    expect(seen.where).toMatchObject({ offeringId: "o1", status: "ACCEPTED", arrangementStatus: { in: ["ACTIVE", "PAUSED"] }, id: { not: "r9" } });
  });
  test("turns rows into arrangements", async () => {
    const db = {
      mateRequest: {
        findMany: async () => [
          { id: "r1", sessionFormat: "GROUP", arrangementType: "RECURRING", requestedStart: SAT("2027-01-09"), recurrenceEveryWeeks: 1, recurrenceWeekday: "SATURDAY", recurrenceLocalStartMinute: 600, recurrenceTimezone: "Africa/Lusaka", recurrenceEndsAt: D("2027-03-01T00:00:00Z"), sessions: [] },
          { id: "r2", sessionFormat: "ONE_ON_ONE", arrangementType: "ONE_TIME", requestedStart: SAT("2027-01-09"), recurrenceEveryWeeks: null, recurrenceWeekday: null, recurrenceLocalStartMinute: null, recurrenceTimezone: null, recurrenceEndsAt: null, sessions: [{ scheduledStart: SAT("2027-01-09"), occurrenceSlotStart: SAT("2027-01-09"), status: "SCHEDULED" }] },
        ],
      },
    } as never;
    const result = await loadArrangements(db, { offeringId: "o1", starts: [SAT("2027-01-16")], durationMinutes: 60 });
    expect(result.map((a) => [a.id, a.format, a.plan !== null])).toEqual([["r1", "GROUP", true], ["r2", "ONE_ON_ONE", false]]);
  });
});

describe("offering format input and changes", () => {
  test("one-on-one forces no capacity", () => {
    expect(parseFormatInput("ONE_ON_ONE", 8)).toEqual({ ok: true, sessionFormat: "ONE_ON_ONE", groupCapacity: null });
  });
  test("group formats need 2 to 50 seats", () => {
    expect(parseFormatInput("GROUP", 6)).toEqual({ ok: true, sessionFormat: "GROUP", groupCapacity: 6 });
    expect(parseFormatInput("BOTH", 2).ok).toBe(true);
    for (const bad of [undefined, null, 1, 51, 2.5, "6"]) expect(parseFormatInput("GROUP", bad).ok).toBe(false);
    expect(parseFormatInput("SOLO", 4).ok).toBe(false);
  });

  const fakeDb = (counts: { GROUP: number; ONE_ON_ONE: number }, starts: number[]) =>
    ({
      mateRequest: { count: async ({ where }: { where: { sessionFormat: "GROUP" | "ONE_ON_ONE" } }) => counts[where.sessionFormat] },
      tutoringSession: { findMany: async () => starts.map((n) => ({ scheduledStart: new Date(n) })) },
    }) as never;

  test("cannot switch to one-on-one while group bookings exist", async () => {
    expect(await formatChangeProblem(fakeDb({ GROUP: 1, ONE_ON_ONE: 0 }, []), { offeringId: "o", next: { sessionFormat: "ONE_ON_ONE", groupCapacity: null } })).not.toBeNull();
    expect(await formatChangeProblem(fakeDb({ GROUP: 0, ONE_ON_ONE: 0 }, []), { offeringId: "o", next: { sessionFormat: "ONE_ON_ONE", groupCapacity: null } })).toBeNull();
  });
  test("cannot go group-only while one-on-one bookings exist, BOTH is always fine", async () => {
    expect(await formatChangeProblem(fakeDb({ GROUP: 0, ONE_ON_ONE: 2 }, []), { offeringId: "o", next: { sessionFormat: "GROUP", groupCapacity: 4 } })).not.toBeNull();
    expect(await formatChangeProblem(fakeDb({ GROUP: 3, ONE_ON_ONE: 2 }, []), { offeringId: "o", next: { sessionFormat: "BOTH", groupCapacity: 4 } })).toBeNull();
  });
  test("seats cannot drop below the busiest upcoming session", async () => {
    const db = fakeDb({ GROUP: 0, ONE_ON_ONE: 0 }, [1000, 1000, 1000, 2000]);
    expect(await formatChangeProblem(db, { offeringId: "o", next: { sessionFormat: "GROUP", groupCapacity: 2 } })).toContain("3");
    expect(await formatChangeProblem(db, { offeringId: "o", next: { sessionFormat: "GROUP", groupCapacity: 3 } })).toBeNull();
  });
});
