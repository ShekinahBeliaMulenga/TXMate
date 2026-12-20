/** Dates and times for the app, all in Zambian time unless a zone is given. Pure, so it can be tested. */

export type ZoneKind = "weekday" | "dayNum" | "month" | "time" | "full";
export const TIME_ZONE = "Africa/Lusaka";
export const LOCALE = "en-ZM";

export const fmt = (options: Intl.DateTimeFormatOptions, locale = LOCALE) => new Intl.DateTimeFormat(locale, { ...options, timeZone: TIME_ZONE });
export const sessionDateFormatter = fmt({ weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const clockFormatter = fmt({ hour: "2-digit", minute: "2-digit" });
export const dayKeyFormatter = fmt({ year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA");
export const dayLabelFormatter = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });

export const ZONE_OPTIONS: Record<ZoneKind, Intl.DateTimeFormatOptions> = {
  weekday: { weekday: "short" },
  dayNum: { day: "numeric" },
  month: { month: "short" },
  time: { hour: "2-digit", minute: "2-digit" },
  full: { weekday: "short", day: "numeric", month: "short" },
};
export const zoneFormatterCache = new Map<string, Intl.DateTimeFormat>();

/** Formats a timestamp in any time zone. Unknown zones fall back to Lusaka instead of throwing. */
export function zoneFormat(value: string, timeZone: string, kind: ZoneKind) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const zone = timeZone || TIME_ZONE;
  const key = `${kind}|${zone}`;
  let formatter = zoneFormatterCache.get(key);
  if (!formatter) {
    try { formatter = new Intl.DateTimeFormat(LOCALE, { ...ZONE_OPTIONS[kind], timeZone: zone }); }
    catch { formatter = new Intl.DateTimeFormat(LOCALE, { ...ZONE_OPTIONS[kind], timeZone: TIME_ZONE }); }
    zoneFormatterCache.set(key, formatter);
  }
  return formatter.format(date);
}

export type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };
export const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

/** Wall-clock parts of `date` in `timeZone` (throws RangeError for an unknown zone). */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  let formatter = partsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    partsFormatterCache.set(timeZone, formatter);
  }
  const parts: Record<string, number> = {};
  for (const { type, value } of formatter.formatToParts(date)) parts[type] = Number(value);
  return parts as ZonedParts;
}

export function toDateTimeLocalValue(value: Date, timeZone = TIME_ZONE): string {
  const p = zonedParts(value, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** Converts a datetime-local wall-clock value in the selected time zone to UTC safely (null if invalid or nonexistent). */
export function parseDateTimeLocal(value: string, timeZone = TIME_ZONE): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const wallClockUtc = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wallClockUtc;
  try {
    for (let i = 0; i < 6; i++) {
      const p = zonedParts(new Date(guess), timeZone);
      const corrected = guess + wallClockUtc - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      if (corrected === guess) break;
      guess = corrected;
    }
    const p = zonedParts(new Date(guess), timeZone);
    return p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute && p.second === 0 ? new Date(guess) : null;
  } catch {
    return null;
  }
}

export function formatSessionDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : sessionDateFormatter.format(date);
}
export function formatClock(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : clockFormatter.format(date);
}
export const dayKey = (date: Date) => dayKeyFormatter.format(date);
