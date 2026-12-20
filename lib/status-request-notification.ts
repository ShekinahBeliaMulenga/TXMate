import { statusTargetLabel, type ChangeTarget } from "@/lib/status-change-rules";
import type { OnceNotification } from "@/lib/notify";

const PROFILE_URL = "/student/profile";

/**
 * The notice a student gets when an administrator decides their status request. An approval says what they are now shown
 * as; a rejection includes the reviewer's reason, written for the student, so they know what to fix. One decision, one
 * notice: the key is the request's id, so a retry cannot send it twice.
 */
export function statusRequestDecisionNotification(input: { userId: string; requestId: string; decision: "APPROVED" | "REJECTED"; target: ChangeTarget; reason?: string | null }): OnceNotification {
  const approved = input.decision === "APPROVED";
  const label = statusTargetLabel(input.target);
  return {
    userId: input.userId,
    dedupeKey: `status-request:${input.requestId}`,
    type: "VERIFICATION_UPDATED",
    title: approved ? `You are now shown as: ${label}` : "Status change not approved",
    body: approved
      ? "An admin checked your documents and updated your profile."
      : input.reason ? `Your request was not approved. ${input.reason}` : "Your request was not approved. Open your profile to read the feedback and send it again.",
    url: PROFILE_URL,
    data: { decision: input.decision, target: input.target },
  };
}
