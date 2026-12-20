import { describe, expect, it } from "bun:test";
import { verificationDecisionNotification, verificationDocumentRejectedNotification } from "@/lib/verification-notification";
import { safeInternalUrl } from "@/lib/notify";

describe("verification decision notice", () => {
  it("tells an approved mate they are verified", () => {
    const n = verificationDecisionNotification({ userId: "u1", decision: "VERIFIED", historyId: "h1" });
    expect(n.type).toBe("VERIFICATION_UPDATED");
    expect(n.title).toBe("You are verified");
    expect(n.userId).toBe("u1");
    expect(n.data).toEqual({ decision: "VERIFIED" });
  });

  it("points a rejected mate to the feedback without repeating it", () => {
    const n = verificationDecisionNotification({ userId: "u1", decision: "REJECTED", historyId: "h2" });
    expect(n.title).toBe("Verification not approved");
    expect(n.body).toContain("Open Verification");
    expect(n.url).toBe("/student/academic-mate/verification");
  });

  it("is keyed by the decision record, so a retry cannot send it twice, and different decisions differ", () => {
    const a = verificationDecisionNotification({ userId: "u1", decision: "VERIFIED", historyId: "h1" });
    const b = verificationDecisionNotification({ userId: "u1", decision: "VERIFIED", historyId: "h1" });
    const c = verificationDecisionNotification({ userId: "u1", decision: "REJECTED", historyId: "h2" });
    expect(a.dedupeKey).toBe(b.dedupeKey);
    expect(a.dedupeKey).not.toBe(c.dedupeKey);
  });

  it("opens an internal path", () => {
    const n = verificationDecisionNotification({ userId: "u1", decision: "VERIFIED", historyId: "h1" });
    expect(safeInternalUrl(n.url)).toBe(n.url);
  });
});

describe("rejected document notice", () => {
  const at = new Date("2026-12-02T08:00:00Z");
  it("names the document and sends the mate to Verification without repeating the reason", () => {
    const n = verificationDocumentRejectedNotification({ userId: "u1", evidenceId: "e1", kind: "STUDENT_ID", reviewedAt: at });
    expect(n.type).toBe("VERIFICATION_UPDATED");
    expect(n.title).toBe("A document was not accepted");
    expect(n.body).toContain("student id card");
    expect(n.url).toBe("/student/academic-mate/verification");
  });

  it("is keyed by the document and the review time: a retry is the same notice, a later rejection is a new one", () => {
    const a = verificationDocumentRejectedNotification({ userId: "u1", evidenceId: "e1", kind: "PASSPORT", reviewedAt: at });
    const b = verificationDocumentRejectedNotification({ userId: "u1", evidenceId: "e1", kind: "PASSPORT", reviewedAt: new Date(at) });
    const later = verificationDocumentRejectedNotification({ userId: "u1", evidenceId: "e1", kind: "PASSPORT", reviewedAt: new Date(at.getTime() + 60_000) });
    const other = verificationDocumentRejectedNotification({ userId: "u1", evidenceId: "e2", kind: "PASSPORT", reviewedAt: at });
    expect(a.dedupeKey).toBe(b.dedupeKey);
    expect(a.dedupeKey).not.toBe(later.dedupeKey);
    expect(a.dedupeKey).not.toBe(other.dedupeKey);
  });
});
