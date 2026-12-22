/**
 * Rules for graduate accounts: people who have finished their programme and are either waiting to graduate
 * ("COMPLETED": results are out, the ceremony or degree has not happened yet) or already hold the degree ("GRADUATED").
 * Pure functions so the sign-up route and the tests share one definition.
 */

export type AccountType = "STUDENT" | "GRADUATE";
export type GraduateStage = "COMPLETED" | "GRADUATED";

/** How many years back a graduation year can be. The year pickers and the checks use the same limit. */
export const MAX_YEARS_SINCE_GRADUATION = 15;
/** How far ahead someone who has finished can expect to graduate. */
export const MAX_YEARS_UNTIL_GRADUATION = 2;

/** The earliest graduation year accepted in `currentYear`. */
export function earliestGraduationYear(currentYear: number): number {
  return currentYear - MAX_YEARS_SINCE_GRADUATION;
}

export type GraduateInput = { stage: GraduateStage; graduationYear: number };

const isInteger = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);

export function parseAccountType(value: unknown): AccountType | null {
  if (value === undefined || value === null) return "STUDENT";
  return value === "STUDENT" || value === "GRADUATE" ? value : null;
}

export function parseGraduateStage(value: unknown): GraduateStage | null {
  return value === "COMPLETED" || value === "GRADUATED" ? value : null;
}

/**
 * Checks the stage and graduation year. `currentYear` is the calendar year in Zambia.
 * For GRADUATED the year is when the degree was awarded; for COMPLETED it is when they expect to graduate.
 * Returns an error message for the person, or null when the details are acceptable.
 */
export function validateGraduateDetails(stage: unknown, graduationYear: unknown, currentYear: number): { ok: true; value: GraduateInput } | { ok: false; error: string } {
  const parsedStage = parseGraduateStage(stage);
  if (!parsedStage) return { ok: false, error: "Choose whether you have graduated or are waiting to graduate." };
  if (!isInteger(graduationYear)) {
    return { ok: false, error: parsedStage === "GRADUATED" ? "Enter the year you graduated." : "Enter the year you expect to graduate." };
  }
  if (parsedStage === "GRADUATED") {
    const earliest = earliestGraduationYear(currentYear);
    if (graduationYear < earliest || graduationYear > currentYear) {
      return { ok: false, error: `The year you graduated must be between ${earliest} and ${currentYear}.` };
    }
  } else if (graduationYear < currentYear || graduationYear > currentYear + MAX_YEARS_UNTIL_GRADUATION) {
    return { ok: false, error: `The year you expect to graduate must be between ${currentYear} and ${currentYear + MAX_YEARS_UNTIL_GRADUATION}.` };
  }
  return { ok: true, value: { stage: parsedStage, graduationYear } };
}

/** The last year of a programme, chosen by the server so a graduate's profile never depends on a year they picked. */
export function finalProgrammeYear<T extends { yearNumber: number }>(years: T[]): T | null {
  let last: T | null = null;
  for (const year of years) if (!last || year.yearNumber > last.yearNumber) last = year;
  return last;
}

/** The calendar year in Zambia (UTC+2, no daylight saving) for a moment in time. */
export function zambiaYear(now: Date): number {
  return new Date(now.getTime() + 2 * 3_600_000).getUTCFullYear();
}

/** Finished the programme: either already graduated, or results out and waiting for the ceremony. */
export function isGraduateStatus(status: string | null | undefined): status is "GRADUATED" | "COMPLETED" {
  return status === "GRADUATED" || status === "COMPLETED";
}

/**
 * The label shown next to a mate who has finished the programme: "Graduate" or "Awaiting graduation"; null for everyone else.
 * It names the recorded status only. The year is something the person typed in, and "expected 2027" can be out of date
 * by the time someone reads it, so it lives in `graduateTitle` (the hover text) and never headlines the profile.
 */
export function graduateLabel(status: string | null | undefined): string | null {
  if (status === "GRADUATED") return "Graduate";
  if (status === "COMPLETED") return "Awaiting graduation";
  return null;
}

/** The longer wording for a hover title, with the year the person gave. Null when there is nothing to say. */
export function graduateTitle(status: string | null | undefined, graduationYear: number | null | undefined): string | null {
  if (status === "GRADUATED") return graduationYear ? `Graduated in ${graduationYear}` : "Has graduated";
  if (status === "COMPLETED") return graduationYear ? `Finished the programme; expects to graduate in ${graduationYear}` : "Finished the programme; waiting to graduate";
  return null;
}
