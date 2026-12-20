import { validateGraduateDetails, zambiaYear } from "@/lib/graduate-rules";
import { EVIDENCE_LABEL, extensionFor, proofKindsFor, type AllowedType, type EvidenceKind } from "@/lib/verification-evidence";

/**
 * Rules for asking to be shown as awaiting graduation or as a graduate. Pure functions, so the routes, the screens and the
 * tests share one definition. A request carries proof; an admin reads it; the status only changes when it is approved.
 */
export type ChangeTarget = "COMPLETED" | "GRADUATED";

export const MAX_STATUS_FILES = 2;
export const STATUS_NOTE_MAX = 500;
export const STATUS_REQUESTS_PER_HOUR = 5;
export const REASON_MIN = 3;
export const REASON_MAX = 300;

/** What a student in this status may ask to become. A graduate, or a suspended or withdrawn student, may not ask. */
export function allowedTargets(status: string | null | undefined): ChangeTarget[] {
  if (status === "ACTIVE") return ["COMPLETED", "GRADUATED"];
  if (status === "COMPLETED") return ["GRADUATED"];
  return [];
}

export function parseTarget(value: unknown): ChangeTarget | null {
  return value === "COMPLETED" || value === "GRADUATED" ? value : null;
}

export function statusTargetLabel(target: ChangeTarget): string {
  return target === "GRADUATED" ? "Graduate" : "Awaiting graduation";
}

/** One line for lists and notices: the status asked for and the year given with it. */
export function statusChangeSummary(target: ChangeTarget, graduationYear: number): string {
  return target === "GRADUATED" ? `Graduate, graduated in ${graduationYear}` : `Awaiting graduation, expected in ${graduationYear}`;
}

/** The documents that count as proof for this change. */
export function proofKindsForTarget(target: ChangeTarget): EvidenceKind[] {
  return proofKindsFor(target);
}

export function proofHintFor(target: ChangeTarget): string {
  const labels = proofKindsForTarget(target).map((kind) => EVIDENCE_LABEL[kind].toLowerCase());
  return `Upload your ${labels.join(" or ")}.`;
}

export function parseStatusNote(value: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, error: "The note must be text." };
  const text = value.trim();
  if (text.length > STATUS_NOTE_MAX) return { ok: false, error: `Keep the note under ${STATUS_NOTE_MAX} characters.` };
  return { ok: true, value: text === "" ? null : text };
}

export type StatusRequestInput = { from: string | null | undefined; target: unknown; graduationYear: unknown; kinds: EvidenceKind[]; currentYear: number };

/** Checks the whole request before anything is stored. Returns the clean values, or one message for the person. */
export function validateStatusRequest(input: StatusRequestInput): { ok: true; value: { target: ChangeTarget; graduationYear: number } } | { ok: false; error: string } {
  const target = parseTarget(input.target);
  if (!target) return { ok: false, error: "Choose whether you are awaiting graduation or have graduated." };
  if (!allowedTargets(input.from).includes(target)) return { ok: false, error: "Your account cannot be changed to that status from where it is now." };
  const year = validateGraduateDetails(target, input.graduationYear, input.currentYear);
  if (!year.ok) return year;
  if (input.kinds.length === 0) return { ok: false, error: proofHintFor(target) };
  if (input.kinds.length > MAX_STATUS_FILES) return { ok: false, error: `You can upload up to ${MAX_STATUS_FILES} documents.` };
  const accepted = proofKindsForTarget(target);
  if (input.kinds.some((kind) => !accepted.includes(kind))) return { ok: false, error: proofHintFor(target) };
  return { ok: true, value: { target, graduationYear: year.value.graduationYear } };
}

/**
 * True when someone shown as awaiting graduation gave an expected year that has now passed, so TXMate should ask whether
 * they have graduated. It only prompts; the status never changes by itself.
 */
export function reminderDue(status: string | null | undefined, graduationYear: number | null | undefined, now: Date): boolean {
  return status === "COMPLETED" && typeof graduationYear === "number" && graduationYear < zambiaYear(now);
}

/** Preset reasons an admin can pick when rejecting a request. */
export const STATUS_REJECTION_REASONS = [
  "The document is blurry or cut off",
  "The document does not show your name",
  "The document does not show that you have finished your programme",
  "The year given does not match the document",
  "This is not one of the documents asked for",
] as const;

/** Returns the problem with a decision, or null when it is fine. Rejecting needs a reason the student can read. */
export function decisionProblem(decision: unknown, reason: unknown): string | null {
  if (decision !== "APPROVED" && decision !== "REJECTED") return "Choose approve or reject.";
  if (decision === "APPROVED") return null;
  const text = typeof reason === "string" ? reason.trim() : "";
  if (text.length < REASON_MIN) return "Say why this request is being rejected.";
  if (text.length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
  return null;
}

/** A random, unguessable key that carries no name or personal detail. */
export const statusEvidenceKeyFor = (profileId: string, evidenceId: string, type: AllowedType) => `status/${profileId}/${evidenceId}.${extensionFor(type)}`;
