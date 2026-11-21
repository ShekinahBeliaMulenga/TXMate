import { describe, expect, it } from "bun:test";
import { finalProgrammeYear, parseAccountType, validateGraduateDetails, zambiaYear } from "@/lib/graduate-rules";

describe("graduate rules", () => {
  it("treats a missing account type as a student and rejects unknown ones", () => {
    expect(parseAccountType(undefined)).toBe("STUDENT");
    expect(parseAccountType("GRADUATE")).toBe("GRADUATE");
    expect(parseAccountType("ADMIN")).toBeNull();
  });

  it("accepts a past graduation year and rejects a future one for someone who has graduated", () => {
    expect(validateGraduateDetails("GRADUATED", 2024, 2026).ok).toBe(true);
    expect(validateGraduateDetails("GRADUATED", 2026, 2026).ok).toBe(true);
    expect(validateGraduateDetails("GRADUATED", 2027, 2026).ok).toBe(false);
    expect(validateGraduateDetails("GRADUATED", 1989, 2026).ok).toBe(false);
  });

  it("expects a coming graduation year for someone waiting to graduate", () => {
    expect(validateGraduateDetails("COMPLETED", 2026, 2026).ok).toBe(true);
    expect(validateGraduateDetails("COMPLETED", 2028, 2026).ok).toBe(true);
    expect(validateGraduateDetails("COMPLETED", 2025, 2026).ok).toBe(false);
    expect(validateGraduateDetails("COMPLETED", 2029, 2026).ok).toBe(false);
  });

  it("rejects a missing stage and a year that is not a whole number", () => {
    expect(validateGraduateDetails(undefined, 2024, 2026).ok).toBe(false);
    expect(validateGraduateDetails("GRADUATED", "2024", 2026).ok).toBe(false);
    expect(validateGraduateDetails("GRADUATED", 2024.5, 2026).ok).toBe(false);
    expect(validateGraduateDetails("GRADUATED", Number.NaN, 2026).ok).toBe(false);
  });

  it("picks the last year of a programme", () => {
    expect(finalProgrammeYear([{ yearNumber: 2 }, { yearNumber: 4 }, { yearNumber: 3 }])?.yearNumber).toBe(4);
    expect(finalProgrammeYear([])).toBeNull();
  });

  it("uses the Zambian calendar year around new year", () => {
    expect(zambiaYear(new Date("2026-12-31T21:59:59Z"))).toBe(2026);
    expect(zambiaYear(new Date("2026-12-31T22:00:00Z"))).toBe(2027);
  });
});
