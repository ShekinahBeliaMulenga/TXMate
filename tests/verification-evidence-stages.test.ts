import { describe, expect, it } from "bun:test";
import { applicantStage, blockersForApproval, isMateEligibleStatus, kindAllowedForStage, missingForSubmission, proofKindsFor } from "@/lib/verification-evidence";

const accepted = (kind: Parameters<typeof kindAllowedForStage>[0]) => ({ kind, reviewStatus: "ACCEPTED" as const });

describe("applicant stage", () => {
  it("maps profile status to a stage", () => {
    expect(applicantStage("ACTIVE")).toBe("STUDENT");
    expect(applicantStage("COMPLETED")).toBe("COMPLETED");
    expect(applicantStage("GRADUATED")).toBe("GRADUATED");
    expect(applicantStage(undefined)).toBe("STUDENT");
    expect(applicantStage(null)).toBe("STUDENT");
  });

  it("allows only active, completed and graduated profiles to apply", () => {
    for (const ok of ["ACTIVE", "COMPLETED", "GRADUATED"]) expect(isMateEligibleStatus(ok)).toBe(true);
    for (const no of ["SUSPENDED", "WITHDRAWN", "", null, undefined]) expect(isMateEligibleStatus(no)).toBe(false);
  });
});

describe("proof documents by stage", () => {
  it("asks each stage for its own proof", () => {
    expect(proofKindsFor("STUDENT")).toEqual(["PROOF_OF_ENROLMENT", "ACADEMIC_RESULTS"]);
    expect(proofKindsFor("COMPLETED")).toEqual(["COMPLETION_LETTER", "ACADEMIC_RESULTS"]);
    expect(proofKindsFor("GRADUATED")).toEqual(["DEGREE_CERTIFICATE", "COMPLETION_LETTER"]);
  });

  it("accepts identity documents at every stage and refuses proof meant for another stage", () => {
    for (const stage of ["STUDENT", "COMPLETED", "GRADUATED"] as const) expect(kindAllowedForStage("NATIONAL_ID", stage)).toBe(true);
    expect(kindAllowedForStage("PROOF_OF_ENROLMENT", "GRADUATED")).toBe(false);
    expect(kindAllowedForStage("DEGREE_CERTIFICATE", "STUDENT")).toBe(false);
    expect(kindAllowedForStage("DEGREE_CERTIFICATE", "COMPLETED")).toBe(false);
    expect(kindAllowedForStage("COMPLETION_LETTER", "STUDENT")).toBe(false);
    expect(kindAllowedForStage("ACADEMIC_RESULTS", "GRADUATED")).toBe(false);
  });

  it("keeps the current-student behaviour when no stage is given", () => {
    expect(missingForSubmission([])).toHaveLength(2);
    expect(missingForSubmission([{ kind: "PASSPORT", reviewStatus: "PENDING" }, { kind: "PROOF_OF_ENROLMENT", reviewStatus: "PENDING" }])).toEqual([]);
  });

  it("asks a graduate for a certificate or completion letter, not enrolment", () => {
    const items = [{ kind: "NATIONAL_ID" as const, reviewStatus: "PENDING" as const }, { kind: "PROOF_OF_ENROLMENT" as const, reviewStatus: "PENDING" as const }];
    expect(missingForSubmission(items, "GRADUATED")).toEqual(["your degree certificate or a completion letter"]);
    expect(missingForSubmission([...items, { kind: "DEGREE_CERTIFICATE", reviewStatus: "PENDING" }], "GRADUATED")).toEqual([]);
    expect(missingForSubmission([...items, { kind: "COMPLETION_LETTER", reviewStatus: "PENDING" }], "GRADUATED")).toEqual([]);
  });

  it("does not count a rejected proof", () => {
    const items = [{ kind: "PASSPORT" as const, reviewStatus: "ACCEPTED" as const }, { kind: "DEGREE_CERTIFICATE" as const, reviewStatus: "REJECTED" as const }];
    expect(missingForSubmission(items, "GRADUATED")).toHaveLength(1);
  });

  it("a student awaiting graduation needs a completion letter or results", () => {
    const items = [{ kind: "STUDENT_ID" as const, reviewStatus: "PENDING" as const }];
    expect(missingForSubmission(items, "COMPLETED")).toEqual(["a completion letter or your academic results"]);
    expect(missingForSubmission([...items, { kind: "ACADEMIC_RESULTS", reviewStatus: "PENDING" }], "COMPLETED")).toEqual([]);
  });
});

describe("approval blockers by stage", () => {
  it("blocks a graduate until the certificate or letter is accepted", () => {
    const items = [accepted("NATIONAL_ID"), accepted("PROOF_OF_ENROLMENT")];
    expect(blockersForApproval(items, "GRADUATED")).toEqual(["Neither a degree certificate nor a completion letter has been accepted."]);
    expect(blockersForApproval([...items, accepted("DEGREE_CERTIFICATE")], "GRADUATED")).toEqual([]);
  });

  it("still blocks while documents are unreviewed", () => {
    const items = [accepted("PASSPORT"), accepted("COMPLETION_LETTER"), { kind: "DEGREE_CERTIFICATE" as const, reviewStatus: "PENDING" as const }];
    expect(blockersForApproval(items, "GRADUATED")).toEqual(["Some documents have not been reviewed yet."]);
  });

  it("keeps the student wording by default", () => {
    expect(blockersForApproval([accepted("PASSPORT")])).toEqual(["Neither proof of enrolment nor academic results has been accepted."]);
  });
});
