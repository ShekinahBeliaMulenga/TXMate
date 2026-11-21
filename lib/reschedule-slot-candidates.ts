const WEEKDAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export type AvailabilityWindow = { day: string; startMinute: number; endMinute: number; timezone: string };
export type CandidateSlot = { start: Date; end: Date; timezone: string };

function getLocalParts(date: Date, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const result = { year: value("year"), month: value("month"), day: value("day"), hour: value("hour"), minute: value("minute"), second: value("second") };
    return Object.values(result).every(Number.isFinite) ? result : null;
  } catch {
    return null;
  }
}

export function localDateString(date: Date, timezone: string): string | null {
  const p = getLocalParts(date, timezone);
  return p ? `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}` : null;
}

export function formatLocalClock(date: Date, timezone: string): string | null {
  const p = getLocalParts(date, timezone);
  return p ? `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}` : null;
}

function addCalendarDays(dateString: string, days: number): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function weekdayForDate(dateString: string): string {
  const [year, month, day] = dateString.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

function localTimeToUtc(dateString: string, minuteOfDay: number, timezone: string): Date | null {
  const [year, month, day] = dateString.split("-").map(Number);
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 6; i++) {
    const p = getLocalParts(new Date(guess), timezone);
    if (!p) return null;
    const corrected = guess + target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    if (corrected === guess) break;
    guess = corrected;
  }
  const result = new Date(guess);
  const p = getLocalParts(result, timezone);
  if (!p || p.year !== year || p.month !== month || p.day !== day || p.hour !== hour || p.minute !== minute || p.second !== 0 || result.getUTCMilliseconds() !== 0) return null;
  return result;
}

/** Future start times in the next 30 days that match the weekly windows exactly (one window = one session length). */
export function buildCandidateSlots(input: { windows: AvailabilityWindow[]; now: Date; durationMinutes: number; excludeStart?: Date }): CandidateSlot[] {
  const found = new Map<string, CandidateSlot>();
  for (const window of input.windows) {
    if (window.endMinute - window.startMinute !== input.durationMinutes) continue;
    const today = localDateString(input.now, window.timezone);
    if (!today) continue;
    for (let offset = 0; offset <= 30; offset++) {
      const localDate = addCalendarDays(today, offset);
      if (weekdayForDate(localDate) !== window.day) continue;
      const start = localTimeToUtc(localDate, window.startMinute, window.timezone);
      if (!start || start <= input.now || start.getTime() === input.excludeStart?.getTime()) continue;
      found.set(start.toISOString(), { start, end: new Date(start.getTime() + input.durationMinutes * 60_000), timezone: window.timezone });
    }
  }
  return [...found.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
}
