import { describe, expect, it } from "bun:test";
import { REVOKE_NOTE_PREFIX, REVOKE_REASON_MAX, REVOKE_REASON_MIN, checkRevokeReason, revokeNote } from "@/lib/admin/verification-revoke";
import { verificationRevokedNotification } from "@/lib/verification-notification";
import { AUDIT_ACTIONS } from "@/lib/admin/audit";
import { AUDIT_ACTION_LABEL, auditTone } from "@/lib/admin/audit-types";
import { safeInternalUrl } from "@/lib/notify";

describe("withdrawing verification: the reason", () => {
  it("accepts a real reason and trims it", () => {
    expect(checkRevokeReason("  The student ID shown was not yours.  ")).toEqual({ ok: true, reason: "The student ID shown was not yours." });
  });

  it("needs a written reason of enough length", () => {
    expect(checkRevokeReason("").ok).toBe(false);
    expect(checkRevokeReason("   too short ").ok).toBe(false);
    expect(checkRevokeReason("x".repeat(REVOKE_REASON_MIN)).ok).toBe(true);
    expect(checkRevokeReason("x".repeat(REVOKE_REASON_MIN - 1)).ok).toBe(false);
  });

  it("refuses a reason that is too long, and anything that is not text", () => {
    expect(checkRevokeReason("x".repeat(REVOKE_REASON_MAX)).ok).toBe(true);
    expect(checkRevokeReason("x".repeat(REVOKE_REASON_MAX + 1)).ok).toBe(false);
    for (const value of [undefined, null, 5, {}, ["a reason that is long enough"]]) expect(checkRevokeReason(value).ok).toBe(false);
  });

  it("marks the history note as a withdrawal, so it is not mistaken for an ordinary rejection", () => {
    expect(revokeNote("Not a student any more.")).toBe(`${REVOKE_NOTE_PREFIX}Not a student any more.`);
  });
});

describe("withdrawing verification: notice and audit", () => {
  it("tells the mate what changed and what to do, without repeating the reason", () => {
    const n = verificationRevokedNotification({ userId: "u1", historyId: "h1" });
    expect(n.type).toBe("VERIFICATION_UPDATED");
    expect(n.title).toBe("Your verification was withdrawn");
    expect(n.body).toContain("apply again");
    expect(safeInternalUrl(n.url)).toBe("/student/academic-mate/verification");
  });

  it("is keyed by the history record, so a retry cannot send it twice", () => {
    expect(verificationRevokedNotification({ userId: "u1", historyId: "h1" }).dedupeKey).toBe(verificationRevokedNotification({ userId: "u1", historyId: "h1" }).dedupeKey);
    expect(verificationRevokedNotification({ userId: "u1", historyId: "h1" }).dedupeKey).not.toBe(verificationRevokedNotification({ userId: "u1", historyId: "h2" }).dedupeKey);
  });

  it("is a known audit action with a label and a warning colour", () => {
    expect(AUDIT_ACTIONS).toContain("VERIFICATION_REVOKED");
    expect(AUDIT_ACTION_LABEL.VERIFICATION_REVOKED).toBe("Withdrew verification");
    expect(auditTone("VERIFICATION_REVOKED")).toBe("danger");
  });
});
