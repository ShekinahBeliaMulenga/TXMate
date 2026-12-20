import type { OnceNotification } from "@/lib/notify";
import { EVIDENCE_LABEL, type EvidenceKind } from "@/lib/verification-evidence";

const VERIFICATION_URL = "/student/academic-mate/verification";

/**
 * The notice an Academic Mate gets when an administrator decides their verification. It points them to the Verification
 * page and does not repeat the reviewer's notes: those are written for the record and shown there, in context.
 * One decision, one notice: the key is the decision's history record, so a retry cannot send it twice.
 */
export function verificationDecisionNotification(input: { userId: string; decision: "VERIFIED" | "REJECTED"; historyId: string }): OnceNotification {
  const approved = input.decision === "VERIFIED";
  return {
    userId: input.userId,
    dedupeKey: `verification:${input.historyId}`,
    type: "VERIFICATION_UPDATED",
    title: approved ? "You are verified" : "Verification not approved",
    body: approved
      ? "Your Academic Mate profile has been verified. Students can now find and request you."
      : "Your verification was not approved. Open Verification to read the feedback and send it again.",
    url: VERIFICATION_URL,
    data: { decision: input.decision },
  };
}

/**
 * The notice an Academic Mate gets when one of their documents is rejected while the application is still being reviewed,
 * so they can replace it without waiting for the final decision. Accepted documents send nothing: the final decision
 * covers them, and a notice per accepted file would be noise. The reason is shown next to the document, not repeated here.
 * The key carries the review time, so a document rejected again later is announced again but a retry of the same
 * review is not.
 */
export function verificationDocumentRejectedNotification(input: { userId: string; evidenceId: string; kind: EvidenceKind; reviewedAt: Date }): OnceNotification {
  const label = EVIDENCE_LABEL[input.kind];
  return {
    userId: input.userId,
    dedupeKey: `verification-doc:${input.evidenceId}:${input.reviewedAt.getTime()}`,
    type: "VERIFICATION_UPDATED",
    title: "A document was not accepted",
    body: `Your ${label.toLowerCase()} was not accepted. Open Verification to read why and upload a better one.`,
    url: VERIFICATION_URL,
    data: { kind: input.kind },
  };
}

/**
 * The notice an Academic Mate gets when an administrator withdraws a verification they already had. It says so plainly,
 * says what stops (students can no longer find them as verified) and what to do next, and leaves the reason for the
 * Verification page. Keyed by the history record, so a retry cannot send it twice.
 */
export function verificationRevokedNotification(input: { userId: string; historyId: string }): OnceNotification {
  return {
    userId: input.userId,
    dedupeKey: `verification:${input.historyId}`,
    type: "VERIFICATION_UPDATED",
    title: "Your verification was withdrawn",
    body: "An administrator withdrew your Academic Mate verification, so students can no longer find you. Open Verification to read why and apply again.",
    url: VERIFICATION_URL,
    data: { decision: "REVOKED" },
  };
}
