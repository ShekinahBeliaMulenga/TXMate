import { randomInt } from "node:crypto";

/**
 * Verification codes for downloaded attendance reports. Each PDF or CSV TXMate produces carries a code; anyone given the
 * code can check, on the public verify page, that TXMate issued it and see the headline figures it recorded.
 *
 * The code is twelve characters from an alphabet with nothing easily misread (no 0/O, 1/I/L), so it can be typed from
 * paper: about 59 bits, far too many to guess, and the verify page is rate limited as well.
 */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 12;
const PREFIX = "TXM";
const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
/** Longer input than this is never a code; it is rejected before any work is done. */
const MAX_INPUT_LENGTH = 40;

/** A random code. `random(max)` returns an integer in [0, max); the default is unbiased and cryptographically secure. */
export function generateCertificateCode(random: (max: number) => number = randomInt): string {
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index += 1) code += CODE_ALPHABET[random(CODE_ALPHABET.length)];
  return code;
}

/** "TXM-ABCD-EFGH-JKMN": how a code is printed and typed. */
export function formatCertificateCode(code: string): string {
  return `${PREFIX}-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;
}

/**
 * The stored form of whatever someone typed or pasted: any case, with or without dashes, spaces or the TXM prefix.
 * Returns null when it cannot be a code, so nothing else reaches the database.
 */
export function parseCertificateCode(input: unknown): string | null {
  if (typeof input !== "string" || input.length === 0 || input.length > MAX_INPUT_LENGTH) return null;
  let compact = input.toUpperCase().replace(/[\s-]+/g, "");
  if (compact.length === CODE_LENGTH + PREFIX.length && compact.startsWith(PREFIX)) compact = compact.slice(PREFIX.length);
  return CODE_PATTERN.test(compact) ? compact : null;
}

/** The page where a code can be checked. `origin` is the app's public address, without a trailing slash. */
export function certificateVerifyUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/verify/${formatCertificateCode(code)}`;
}

export type CertificateRole = "STUDENT" | "ACADEMIC_MATE";

export function certificateTitle(role: CertificateRole): string {
  return role === "ACADEMIC_MATE" ? "Academic Mate attendance record" : "Student attendance record";
}
