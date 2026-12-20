/**
 * The words behind the icon-only verification mark. Kept out of the component so the wording is testable
 * and the screen-reader name and hover title always agree.
 */
export type VerificationBadgeStatus = "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";

const LABELS: Record<VerificationBadgeStatus, string> = {
  VERIFIED: "Verified Academic Mate",
  PENDING: "Verification pending",
  REJECTED: "Verification rejected",
  UNVERIFIED: "Not verified",
};

/**
 * True only for a verified Academic Mate who has finished the programme: already graduated, or results out and
 * waiting to graduate. The cap follows the account's recorded status, so it cannot be claimed.
 */
export function showsGraduateCap(status: VerificationBadgeStatus, studentStatus: string | null | undefined): boolean {
  return status === "VERIFIED" && (studentStatus === "GRADUATED" || studentStatus === "COMPLETED");
}

export function verificationBadgeLabel(status: VerificationBadgeStatus, studentStatus?: string | null): string {
  if (!showsGraduateCap(status, studentStatus)) return LABELS[status];
  return studentStatus === "GRADUATED" ? "Verified Academic Mate, graduate" : "Verified Academic Mate, graduating";
}
