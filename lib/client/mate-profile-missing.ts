/**
 * True when an Academic Mate API answered "this person has no Academic Mate profile yet" (status 404 and a message that
 * says so). Pages use it to show a link to the setup page instead of a bare error.
 */
export function isMateProfileMissing(status: number, message: unknown): boolean {
  return status === 404 && typeof message === "string" && /academic mate profile/i.test(message) && /not found|do not have|yet/i.test(message);
}
