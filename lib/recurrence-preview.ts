/**
 * What a recurring arrangement will look like, worked out from the first session's date.
 * Dates are calendar dates (YYYY-MM-DD) in the schedule's timezone, so no time zone maths is needed.
 * The limits match `checkRecurrenceEnd`: room for at least two sessions, and no more than a year.
 */
import { RECURRING_MAX_DAYS } from "@/lib/recurring-end";

const DAY_MS = 24 * 60 * 60 * 1000;
const parse = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type RecurrencePreview = {
  /** Earliest and latest last-day the server will accept. */
  earliest: string;
  latest: string;
  /** How many sessions the chosen end date gives, counting the first. Null until an end date is valid. */
  sessions: number | null;
  /** True when the chosen end date is outside the allowed range. */
  outOfRange: boolean;
};

export function recurrencePreview(input: { firstDate: string; everyWeeks: number; endsOn: string }): RecurrencePreview {
  const first = parse(input.firstDate);
  const step = input.everyWeeks * 7 * DAY_MS;
  const earliest = format(first + step);
  const latest = format(first + RECURRING_MAX_DAYS * DAY_MS);
  if (!input.endsOn) return { earliest, latest, sessions: null, outOfRange: false };
  const outOfRange = input.endsOn < earliest || input.endsOn > latest;
  if (outOfRange) return { earliest, latest, sessions: null, outOfRange };
  // The last session may fall on the end date itself.
  return { earliest, latest, sessions: Math.floor((parse(input.endsOn) - first) / step) + 1, outOfRange };
}
