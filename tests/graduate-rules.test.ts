import { describe, expect, it } from "bun:test";
import { finalProgrammeYear, graduateLabel, graduateTitle, isGraduateStatus, parseAccountType, validateGraduateDetails, zambiaYear } from "@/lib/graduate-rules";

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
    expect(validateGraduateDetails("GRADUATED", 2011, 2026).ok).toBe(true);
    expect(validateGraduateDetails("GRADUATED", 2010, 2026).ok).toBe(false);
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

describe("graduate label", () => {
  it("names the recorded status, without a year, and nobody else", () => {
    expect(graduateLabel("GRADUATED")).toBe("Graduate");
    expect(graduateLabel("COMPLETED")).toBe("Awaiting graduation");
    expect(graduateLabel("ACTIVE")).toBeNull();
    expect(graduateLabel("WITHDRAWN")).toBeNull();
    expect(graduateLabel(undefined)).toBeNull();
    expect(graduateLabel(null)).toBeNull();
  });

  it("keeps the year in the hover wording", () => {
    expect(graduateTitle("GRADUATED", 2024)).toBe("Graduated in 2024");
    expect(graduateTitle("GRADUATED", null)).toBe("Has graduated");
    expect(graduateTitle("COMPLETED", 2027)).toBe("Finished the programme; expects to graduate in 2027");
    expect(graduateTitle("COMPLETED", undefined)).toBe("Finished the programme; waiting to graduate");
    expect(graduateTitle("ACTIVE", 2024)).toBeNull();
  });

  it("recognises both graduate statuses", () => {
    expect(isGraduateStatus("GRADUATED")).toBe(true);
    expect(isGraduateStatus("COMPLETED")).toBe(true);
    expect(isGraduateStatus("ACTIVE")).toBe(false);
    expect(isGraduateStatus(undefined)).toBe(false);
  });
});
