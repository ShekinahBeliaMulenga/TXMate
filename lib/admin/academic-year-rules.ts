/**
 * Rules for an academic year, kept free of the database so they can be tested on their own.
 * Dates travel as plain "YYYY-MM-DD" text and are stored as the whole day in UTC: the start at 00:00 and the end at
 * 23:59:59.999, the same convention the existing CBU setup script uses.
 */

export const YEAR_NAME_MAX = 40;
/** Longer than this between the two dates is almost certainly a typo in the year. */
export const YEAR_MAX_DAYS = 550;

export type YearInput = { name: string; startDate: string; endDate: string };
export type YearDates = { name: string; start: Date; end: Date };

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2027-01-31" to a Date, or null when the text is not a real calendar day (so "2027-02-30" is refused). */
function parseDay(text: string, endOfDay: boolean): Date | null {
  const match = DAY.exec(text.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function cleanYearName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

/** Returns the dates to store, or the one thing to fix. */
export function validateYear(input: YearInput): { ok: true; value: YearDates } | { ok: false; error: string } {
  const name = cleanYearName(input.name);
  if (name.length === 0) return { ok: false, error: "Enter a name for the year, for example 2027 or 2026/2027." };
  if (name.length > YEAR_NAME_MAX) return { ok: false, error: `The name can be at most ${YEAR_NAME_MAX} characters.` };
  const start = parseDay(input.startDate, false);
  const end = parseDay(input.endDate, true);
  if (!start) return { ok: false, error: "Enter a valid start date." };
  if (!end) return { ok: false, error: "Enter a valid end date." };
  if (end.getTime() <= start.getTime()) return { ok: false, error: "The end date must be after the start date." };
  const days = (end.getTime() - start.getTime()) / 86_400_000;
  if (days > YEAR_MAX_DAYS) return { ok: false, error: "An academic year cannot be longer than about 18 months. Check the dates." };
  return { ok: true, value: { name, start, end } };
}

/** Two years overlap when each starts before the other ends. Years that only share no day do not. */
export function yearsOverlap(a: { start: Date; end: Date }, b: { start: Date; end: Date }): boolean {
  return a.start.getTime() <= b.end.getTime() && b.start.getTime() <= a.end.getTime();
}

/** A starting suggestion for the name: "2027" when both dates fall in one calendar year, otherwise "2026/2027". */
export function suggestYearName(startDate: string, endDate: string): string {
  const start = parseDay(startDate, false);
  const end = parseDay(endDate, true);
  if (!start || !end) return "";
  const from = start.getUTCFullYear();
  const to = end.getUTCFullYear();
  return from === to ? String(from) : `${from}/${to}`;
}

/** Back to the "YYYY-MM-DD" a date input shows. */
export function dayText(date: Date): string {
  return date.toISOString().slice(0, 10);
}
