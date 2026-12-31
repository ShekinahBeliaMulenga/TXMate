import { ACTIVE_SESSION_STATUSES } from "@/lib/academic-mate-availability";
import { getRecurringOccurrencesOverlappingRange, type RecurringArrangementPlan } from "@/lib/recurring-arrangements";

/**
 * Seats in group sessions.
 *
 * Only accepted bookings take a seat; a pending request never does. A booking holds its seat for every date of its
 * arrangement, so the check for a recurring group runs over the whole series.
 */

export type OfferingFormat = "ONE_ON_ONE" | "GROUP" | "BOTH";
export type BookingFormat = "ONE_ON_ONE" | "GROUP";
export const MIN_GROUP_CAPACITY = 2;
export const MAX_GROUP_CAPACITY = 50;

export type SlotVerdict = "ok" | "taken" | "full";

/** Can an offering with this format take a booking of the requested kind? */
export function formatAllowed(offering: OfferingFormat, requested: BookingFormat): boolean {
  return offering === "BOTH" || offering === requested;
}

/** The format a booking gets when the student did not choose: the offering's only format, or one-on-one when it offers both. */
export function defaultBookingFormat(offering: OfferingFormat): BookingFormat {
  return offering === "GROUP" ? "GROUP" : "ONE_ON_ONE";
}

/** Seats a booking of this kind can fill in one session. One-on-one is always a single seat. */
export function seatLimit(offering: { sessionFormat: OfferingFormat; groupCapacity: number | null }, requested: BookingFormat): number {
  if (requested === "ONE_ON_ONE") return 1;
  return offering.groupCapacity ?? 1;
}

/**
 * Can one more booking join a slot that already holds these accepted bookings?
 * - An empty slot takes anything.
 * - A one-on-one booking needs the slot to itself, and nobody can join a one-on-one booking.
 * - A group booking joins only a group slot with a seat left.
 */
export function judgeSlot(input: { requested: BookingFormat; limit: number; occupants: { format: BookingFormat }[] }): SlotVerdict {
  const { requested, limit, occupants } = input;
  if (occupants.length === 0) return "ok";
  if (requested === "ONE_ON_ONE" || occupants.some((occupant) => occupant.format === "ONE_ON_ONE")) return "taken";
  return occupants.length >= limit ? "full" : "ok";
}

export type Arrangement = {
  id: string;
  format: BookingFormat;
  plan: RecurringArrangementPlan | null;
  /** Its sessions that could matter for the dates being checked. */
  sessions: { scheduledStart: Date; occurrenceSlotStart: Date; status: string }[];
};

const isActive = (status: string) => (ACTIVE_SESSION_STATUSES as readonly string[]).includes(status);

/**
 * Which of these arrangements hold a seat in the session starting at `start`.
 * A session that exists decides for itself (a cancelled date frees the seat, a moved date holds the seat at its new time).
 * A date that has no session yet, because they are made 30 days ahead, is read from the arrangement's schedule.
 */
export function arrangementsAt(arrangements: Arrangement[], start: Date, durationMinutes: number): Arrangement[] {
  const time = start.getTime();
  return arrangements.filter((arrangement) => {
    if (arrangement.sessions.some((session) => session.scheduledStart.getTime() === time && isActive(session.status))) return true;
    if (!arrangement.plan) return false;
    if (arrangement.sessions.some((session) => session.occurrenceSlotStart.getTime() === time)) return false;
    const range = getRecurringOccurrencesOverlappingRange(arrangement.plan, start, new Date(time + durationMinutes * 60_000), durationMinutes);
    // A schedule that cannot be read counts as holding the seat, so nobody is double-booked because of bad data.
    return range === null || range.some((occurrence) => occurrence.getTime() === time);
  });
}

export type SlotProblem = { start: Date; verdict: Exclude<SlotVerdict, "ok">; seats: number; limit: number };

/** The first date in the list that cannot take this booking, or null when every date can. */
export function firstProblemSlot(input: {
  starts: Date[];
  durationMinutes: number;
  requested: BookingFormat;
  limit: number;
  arrangements: Arrangement[];
}): SlotProblem | null {
  for (const start of [...input.starts].sort((a, b) => a.getTime() - b.getTime())) {
    const occupants = arrangementsAt(input.arrangements, start, input.durationMinutes).map((arrangement) => ({ format: arrangement.format }));
    const verdict = judgeSlot({ requested: input.requested, limit: input.limit, occupants });
    if (verdict !== "ok") return { start, verdict, seats: occupants.length, limit: input.limit };
  }
  return null;
}

type Db = Pick<typeof import("@/lib/prisma").prisma, "mateRequest">;

/**
 * The accepted bookings of one offering that may hold a seat on any of these dates. A booking that is still pending,
 * declined, cancelled or ended is not included. Pass `excludeRequestId` for the booking being decided.
 */
export async function loadArrangements(
  db: Db,
  input: { offeringId: string; starts: Date[]; durationMinutes: number; excludeRequestId?: string },
): Promise<Arrangement[]> {
  if (input.starts.length === 0) return [];
  const times = input.starts.map((start) => start.getTime());
  const from = new Date(Math.min(...times) - 24 * 60 * 60_000);
  const to = new Date(Math.max(...times) + input.durationMinutes * 60_000 + 24 * 60 * 60_000);
  const rows = await db.mateRequest.findMany({
    where: {
      offeringId: input.offeringId,
      status: "ACCEPTED",
      arrangementStatus: { in: ["ACTIVE", "PAUSED"] },
      ...(input.excludeRequestId ? { id: { not: input.excludeRequestId } } : {}),
    },
    select: {
      id: true,
      sessionFormat: true,
      arrangementType: true,
      requestedStart: true,
      recurrenceEveryWeeks: true,
      recurrenceWeekday: true,
      recurrenceLocalStartMinute: true,
      recurrenceTimezone: true,
      recurrenceEndsAt: true,
      sessions: {
        where: { OR: [{ scheduledStart: { gte: from, lt: to } }, { occurrenceSlotStart: { gte: from, lt: to } }] },
        select: { scheduledStart: true, occurrenceSlotStart: true, status: true },
      },
    },
    // A group offering holds at most 50 seats, so this is a ceiling for odd data, not a page size.
    take: 500,
  });
  return rows.map((row) => ({
    id: row.id,
    format: row.sessionFormat,
    sessions: row.sessions,
    plan:
      row.arrangementType === "RECURRING" && row.requestedStart
        ? {
            anchorStart: row.requestedStart,
            everyWeeks: row.recurrenceEveryWeeks,
            weekday: row.recurrenceWeekday,
            localStartMinute: row.recurrenceLocalStartMinute,
            timezone: row.recurrenceTimezone,
            endsAt: row.recurrenceEndsAt,
          }
        : null,
  }));
}

/** Checks the format and capacity a mate submits for an offering. Capacity only applies to group formats. */
export function parseFormatInput(
  format: unknown,
  capacity: unknown,
): { ok: true; sessionFormat: OfferingFormat; groupCapacity: number | null } | { ok: false; error: string } {
  if (format !== "ONE_ON_ONE" && format !== "GROUP" && format !== "BOTH") {
    return { ok: false, error: "sessionFormat must be ONE_ON_ONE, GROUP or BOTH." };
  }
  if (format === "ONE_ON_ONE") return { ok: true, sessionFormat: format, groupCapacity: null };
  if (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < MIN_GROUP_CAPACITY || capacity > MAX_GROUP_CAPACITY) {
    return { ok: false, error: `Set the number of seats, from ${MIN_GROUP_CAPACITY} to ${MAX_GROUP_CAPACITY}.` };
  }
  return { ok: true, sessionFormat: format, groupCapacity: capacity };
}

/**
 * Whether an offering's existing bookings still fit a new format or capacity. Returns a message for the mate when they
 * do not, or null when the change is safe. Looks at accepted, running arrangements and their upcoming sessions.
 */
export async function formatChangeProblem(
  db: Pick<typeof import("@/lib/prisma").prisma, "mateRequest" | "tutoringSession">,
  input: { offeringId: string; next: { sessionFormat: OfferingFormat; groupCapacity: number | null }; now?: Date },
): Promise<string | null> {
  const live = { offeringId: input.offeringId, status: "ACCEPTED" as const, arrangementStatus: { in: ["ACTIVE" as const, "PAUSED" as const] } };
  const { sessionFormat, groupCapacity } = input.next;
  if (sessionFormat !== "BOTH") {
    const blocking = sessionFormat === "ONE_ON_ONE" ? "GROUP" : "ONE_ON_ONE";
    const count = await db.mateRequest.count({ where: { ...live, sessionFormat: blocking } });
    if (count > 0) {
      return sessionFormat === "ONE_ON_ONE"
        ? "Students are already booked into group sessions for this course. End or cancel those first."
        : "Students are already booked one-on-one for this course. End or cancel those first.";
    }
  }
  if (sessionFormat !== "ONE_ON_ONE" && groupCapacity !== null) {
    const upcoming = await db.tutoringSession.findMany({
      where: {
        request: { ...live, sessionFormat: "GROUP" },
        status: { in: ["SCHEDULED", "IN_PROGRESS"] },
        scheduledStart: { gte: input.now ?? new Date() },
      },
      select: { scheduledStart: true },
      take: 5000,
    });
    const perStart = new Map<number, number>();
    let most = 0;
    for (const row of upcoming) {
      const key = row.scheduledStart.getTime();
      const n = (perStart.get(key) ?? 0) + 1;
      perStart.set(key, n);
      if (n > most) most = n;
    }
    if (most > groupCapacity) return `A session already has ${most} students booked. Seats cannot go below that.`;
  }
  return null;
}
