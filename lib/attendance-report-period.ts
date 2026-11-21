/**
 * Date ranges for the attendance report. Every boundary is a calendar day in Zambia (UTC+2 all year, no daylight
 * saving), so "this month" means the same thing to the person reading the report as it does on their phone.
 */
export const REPORT_PERIODS = ["week", "month", "last-month", "30d", "year", "all", "custom"] as const;
export type ReportPeriodKey = (typeof REPORT_PERIODS)[number];

export type ReportPeriod = {
  key: ReportPeriodKey;
  /** Inclusive start, or null for "all time". */
  from: Date | null;
  /** Inclusive end, or null for "all time". */
  to: Date | null;
  /** Human wording, such as "1 Nov 2026 to 30 Nov 2026". */
  label: string;
};

const OFFSET_MS = 2 * 3_600_000;
const DAY_MS = 86_400_000;
const MAX_CUSTOM_DAYS = 3660;

type DayParts = { year: number; month: number; day: number };

function localDay(instant: Date): DayParts {
  const shifted = new Date(instant.getTime() + OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate() };
}
/** The instant a local calendar day begins. Out-of-range months and days roll over, which is how "last month" and "day 0" work. */
function dayStart(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day) - OFFSET_MS);
}
function dayEnd(year: number, month: number, day: number): Date {
  return new Date(dayStart(year, month, day + 1).getTime() - 1);
}

const LABEL_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "1 Nov 2026" for an instant, read as a Zambian calendar day. */
export function formatReportDay(instant: Date): string {
  return LABEL_FORMAT.format(new Date(instant.getTime() + OFFSET_MS));
}
function labelFor(from: Date, to: Date): string {
  return `${formatReportDay(from)} to ${formatReportDay(to)}`;
}

/** Reads "2026-11-15"; returns null for anything that isn't a real calendar date. */
export function parseDateInput(value: string | null | undefined): DayParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return null;
  const check = new Date(Date.UTC(year, month, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function isReportPeriodKey(value: string | null | undefined): value is ReportPeriodKey {
  return (REPORT_PERIODS as readonly string[]).includes(value ?? "");
}

export type PeriodResult = { ok: true; period: ReportPeriod } | { ok: false; error: string };

export function resolveReportPeriod(input: { key: ReportPeriodKey; from?: string | null; to?: string | null }, now: Date = new Date()): PeriodResult {
  const today = localDay(now);
  const make = (key: ReportPeriodKey, from: Date, to: Date): PeriodResult => ({ ok: true, period: { key, from, to, label: labelFor(from, to) } });

  switch (input.key) {
    case "all":
      return { ok: true, period: { key: "all", from: null, to: null, label: "All time" } };
    case "month":
      return make("month", dayStart(today.year, today.month, 1), dayEnd(today.year, today.month + 1, 0));
    case "last-month":
      return make("last-month", dayStart(today.year, today.month - 1, 1), dayEnd(today.year, today.month, 0));
    case "year":
      return make("year", dayStart(today.year, 0, 1), dayEnd(today.year, 11, 31));
    case "30d":
      return make("30d", dayStart(today.year, today.month, today.day - 29), dayEnd(today.year, today.month, today.day));
    case "week": {
      // Weeks run Monday to Sunday.
      const weekday = new Date(Date.UTC(today.year, today.month, today.day)).getUTCDay();
      const sinceMonday = (weekday + 6) % 7;
      return make("week", dayStart(today.year, today.month, today.day - sinceMonday), dayEnd(today.year, today.month, today.day - sinceMonday + 6));
    }
    case "custom": {
      const from = parseDateInput(input.from);
      const to = parseDateInput(input.to);
      if (!from || !to) return { ok: false, error: "Choose a start and an end date." };
      const start = dayStart(from.year, from.month, from.day);
      const end = dayEnd(to.year, to.month, to.day);
      if (end.getTime() < start.getTime()) return { ok: false, error: "The end date can't be before the start date." };
      if ((end.getTime() - start.getTime()) / DAY_MS > MAX_CUSTOM_DAYS) return { ok: false, error: "Choose a range of 10 years or less." };
      return make("custom", start, end);
    }
  }
}

/** "2026-11-15" for an instant, read as a Zambian calendar day. */
export function localDateKey(instant: Date): string {
  const p = localDay(instant);
  return `${String(p.year).padStart(4, "0")}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}
/** "09:30" for an instant, in Zambian time. */
export function localClock(instant: Date): string {
  const shifted = new Date(instant.getTime() + OFFSET_MS);
  return `${String(shifted.getUTCHours()).padStart(2, "0")}:${String(shifted.getUTCMinutes()).padStart(2, "0")}`;
}
