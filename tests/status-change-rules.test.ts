import { describe, expect, it } from "bun:test";
import { MAX_STATUS_FILES, STATUS_NOTE_MAX, allowedTargets, decisionProblem, parseStatusNote, parseTarget, proofHintFor, proofKindsForTarget, reminderDue, statusChangeSummary, statusEvidenceKeyFor, validateStatusRequest } from "@/lib/status-change-rules";
import { statusRequestDecisionNotification } from "@/lib/status-request-notification";
import { safeInternalUrl } from "@/lib/notify";

const base = { currentYear: 2026 };

describe("which changes a student may ask for", () => {
  it("lets a current student ask for either, and someone awaiting graduation ask only for graduate", () => {
    expect(allowedTargets("ACTIVE")).toEqual(["COMPLETED", "GRADUATED"]);
    expect(allowedTargets("COMPLETED")).toEqual(["GRADUATED"]);
  });
  it("gives graduates, suspended and withdrawn students nothing to ask for", () => {
    for (const status of ["GRADUATED", "SUSPENDED", "WITHDRAWN", null, undefined, "nonsense"]) expect(allowedTargets(status)).toEqual([]);
  });
  it("only parses the two targets", () => {
    expect(parseTarget("COMPLETED")).toBe("COMPLETED");
    expect(parseTarget("GRADUATED")).toBe("GRADUATED");
    for (const bad of ["ACTIVE", "SUSPENDED", "", null, 1]) expect(parseTarget(bad)).toBeNull();
  });
});

describe("proof for a change", () => {
  it("asks for a completion letter or results when awaiting graduation, and a degree certificate or letter when graduated", () => {
    expect(proofKindsForTarget("COMPLETED")).toEqual(["COMPLETION_LETTER", "ACADEMIC_RESULTS"]);
    expect(proofKindsForTarget("GRADUATED")).toEqual(["DEGREE_CERTIFICATE", "COMPLETION_LETTER"]);
    expect(proofHintFor("GRADUATED")).toBe("Upload your degree certificate or completion letter.");
  });
});

describe("validating a request", () => {
  it("accepts a good request for each target", () => {
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: 2027, kinds: ["COMPLETION_LETTER"] })).toEqual({ ok: true, value: { target: "COMPLETED", graduationYear: 2027 } });
    expect(validateStatusRequest({ ...base, from: "COMPLETED", target: "GRADUATED", graduationYear: 2026, kinds: ["DEGREE_CERTIFICATE", "COMPLETION_LETTER"] })).toEqual({ ok: true, value: { target: "GRADUATED", graduationYear: 2026 } });
  });
  it("refuses a change the current status does not allow", () => {
    for (const [from, target] of [["COMPLETED", "COMPLETED"], ["GRADUATED", "GRADUATED"], ["SUSPENDED", "GRADUATED"], ["WITHDRAWN", "COMPLETED"]]) {
      const result = validateStatusRequest({ ...base, from, target, graduationYear: 2026, kinds: ["COMPLETION_LETTER"] });
      expect(result.ok).toBe(false);
    }
  });
  it("checks the year against the status asked for", () => {
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "GRADUATED", graduationYear: 2027, kinds: ["DEGREE_CERTIFICATE"] }).ok).toBe(false);
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: 2025, kinds: ["COMPLETION_LETTER"] }).ok).toBe(false);
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: "2027", kinds: ["COMPLETION_LETTER"] }).ok).toBe(false);
  });
  it("needs one to two documents of the right kind", () => {
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: 2027, kinds: [] }).ok).toBe(false);
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: 2027, kinds: ["DEGREE_CERTIFICATE"] }).ok).toBe(false);
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: 2027, kinds: ["STUDENT_ID"] }).ok).toBe(false);
    expect(validateStatusRequest({ ...base, from: "ACTIVE", target: "COMPLETED", graduationYear: 2027, kinds: ["COMPLETION_LETTER", "ACADEMIC_RESULTS", "COMPLETION_LETTER"] }).ok).toBe(false);
    expect(MAX_STATUS_FILES).toBe(2);
  });
});

describe("notes and decisions", () => {
  it("keeps notes short and treats blank as none", () => {
    expect(parseStatusNote(undefined)).toEqual({ ok: true, value: null });
    expect(parseStatusNote("   ")).toEqual({ ok: true, value: null });
    expect(parseStatusNote(" Results released ")).toEqual({ ok: true, value: "Results released" });
    expect(parseStatusNote("x".repeat(STATUS_NOTE_MAX + 1)).ok).toBe(false);
    expect(parseStatusNote(5).ok).toBe(false);
  });
  it("needs a reason to reject but not to approve", () => {
    expect(decisionProblem("APPROVED", undefined)).toBeNull();
    expect(decisionProblem("REJECTED", "The document is blurry")).toBeNull();
    expect(decisionProblem("REJECTED", "  ")).not.toBeNull();
    expect(decisionProblem("REJECTED", "x".repeat(301))).not.toBeNull();
    expect(decisionProblem("MAYBE", "x")).not.toBeNull();
  });
});

describe("the reminder", () => {
  it("only prompts someone awaiting graduation whose expected year has passed", () => {
    const now = new Date("2027-03-01T10:00:00Z");
    expect(reminderDue("COMPLETED", 2026, now)).toBe(true);
    expect(reminderDue("COMPLETED", 2027, now)).toBe(false);
    expect(reminderDue("COMPLETED", null, now)).toBe(false);
    expect(reminderDue("ACTIVE", 2020, now)).toBe(false);
    expect(reminderDue("GRADUATED", 2020, now)).toBe(false);
  });
  it("counts the year in Zambia, not in UTC", () => {
    // 23:30 UTC on 31 December is already 1 January in Zambia.
    expect(reminderDue("COMPLETED", 2026, new Date("2026-12-31T23:30:00Z"))).toBe(true);
    expect(reminderDue("COMPLETED", 2026, new Date("2026-12-31T21:30:00Z"))).toBe(false);
  });
});

describe("wording and keys", () => {
  it("describes a change in one line", () => {
    expect(statusChangeSummary("GRADUATED", 2025)).toBe("Graduate, graduated in 2025");
    expect(statusChangeSummary("COMPLETED", 2027)).toBe("Awaiting graduation, expected in 2027");
  });
  it("makes storage keys that carry no personal detail", () => {
    expect(statusEvidenceKeyFor("p1", "e1", "application/pdf")).toBe("status/p1/e1.pdf");
  });
});

describe("decision notice", () => {
  it("says what the student is now shown as when approved", () => {
    const n = statusRequestDecisionNotification({ userId: "u1", requestId: "r1", decision: "APPROVED", target: "GRADUATED" });
    expect(n.type).toBe("VERIFICATION_UPDATED");
    expect(n.title).toBe("You are now shown as: Graduate");
    expect(n.userId).toBe("u1");
    expect(n.data).toEqual({ decision: "APPROVED", target: "GRADUATED" });
  });
  it("includes the reviewer's reason when rejected", () => {
    const n = statusRequestDecisionNotification({ userId: "u1", requestId: "r2", decision: "REJECTED", target: "COMPLETED", reason: "The document is blurry or cut off" });
    expect(n.title).toBe("Status change not approved");
    expect(n.body).toContain("The document is blurry or cut off");
    expect(statusRequestDecisionNotification({ userId: "u1", requestId: "r2", decision: "REJECTED", target: "COMPLETED" }).body).toContain("Open your profile");
  });
  it("is keyed by the request, so a retry cannot send it twice, and opens an internal path", () => {
    const a = statusRequestDecisionNotification({ userId: "u1", requestId: "r1", decision: "APPROVED", target: "GRADUATED" });
    const b = statusRequestDecisionNotification({ userId: "u1", requestId: "r1", decision: "APPROVED", target: "GRADUATED" });
    const c = statusRequestDecisionNotification({ userId: "u1", requestId: "r3", decision: "APPROVED", target: "GRADUATED" });
    expect(a.dedupeKey).toBe(b.dedupeKey);
    expect(a.dedupeKey).not.toBe(c.dedupeKey);
    expect(safeInternalUrl(a.url)).toBe(a.url);
  });
});
