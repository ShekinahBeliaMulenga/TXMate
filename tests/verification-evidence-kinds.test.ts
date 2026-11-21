import { describe, expect, it } from "bun:test";
import { EVIDENCE_HINT, EVIDENCE_KINDS, EVIDENCE_LABEL, isEvidenceKind, missingForSubmission } from "@/lib/verification-evidence";

describe("evidence kinds", () => {
  it("gives every kind a label and a hint, including the graduate documents", () => {
    for (const kind of EVIDENCE_KINDS) {
      expect(EVIDENCE_LABEL[kind].length).toBeGreaterThan(0);
      expect(EVIDENCE_HINT[kind].length).toBeGreaterThan(0);
    }
    expect(isEvidenceKind("DEGREE_CERTIFICATE")).toBe(true);
    expect(isEvidenceKind("COMPLETION_LETTER")).toBe(true);
    expect(isEvidenceKind("SELFIE")).toBe(false);
  });

  it("does not let a graduate document satisfy the current-student requirements", () => {
    const missing = missingForSubmission([{ kind: "DEGREE_CERTIFICATE", reviewStatus: "PENDING" }]);
    expect(missing).toHaveLength(2);
  });
});
