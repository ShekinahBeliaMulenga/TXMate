import { describe, expect, test } from "bun:test";
import { showsGraduateCap, verificationBadgeLabel } from "@/lib/verification-badge-label";

describe("graduate cap on the verification badge", () => {
  test("a verified graduate or a verified mate awaiting graduation gets the cap", () => {
    expect(showsGraduateCap("VERIFIED", "GRADUATED")).toBe(true);
    expect(showsGraduateCap("VERIFIED", "COMPLETED")).toBe(true);
  });

  test("current students and unknown statuses do not", () => {
    for (const studentStatus of ["ACTIVE", "SUSPENDED", "WITHDRAWN", null, undefined]) expect(showsGraduateCap("VERIFIED", studentStatus)).toBe(false);
  });

  test("a graduate who is not verified does not get it", () => {
    for (const status of ["PENDING", "REJECTED", "UNVERIFIED"] as const) {
      expect(showsGraduateCap(status, "GRADUATED")).toBe(false);
      expect(showsGraduateCap(status, "COMPLETED")).toBe(false);
    }
  });

  test("labels name the status, and the graduate stage", () => {
    expect(verificationBadgeLabel("VERIFIED")).toBe("Verified Academic Mate");
    expect(verificationBadgeLabel("VERIFIED", "ACTIVE")).toBe("Verified Academic Mate");
    expect(verificationBadgeLabel("VERIFIED", "GRADUATED")).toBe("Verified Academic Mate, graduate");
    expect(verificationBadgeLabel("VERIFIED", "COMPLETED")).toBe("Verified Academic Mate, graduating");
    expect(verificationBadgeLabel("PENDING", "GRADUATED")).toBe("Verification pending");
  });
});
