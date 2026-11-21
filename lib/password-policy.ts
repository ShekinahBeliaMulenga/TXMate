/**
 * Password rules shared by registration, change password, set password and reset password.
 * The same check runs on the server (lib/auth.ts), so skipping the form does not skip the rules.
 * Signing in is never checked against these rules, so an existing password keeps working.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

/** One line of the checklist shown under a new-password field. */
export const PASSWORD_RULES: { id: string; label: string; test: (password: string) => boolean }[] = [
  { id: "length", label: `${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`, test: (p) => p.length >= PASSWORD_MIN_LENGTH && p.length <= PASSWORD_MAX_LENGTH },
  { id: "lower", label: "A lowercase letter", test: (p) => /\p{Ll}/u.test(p) },
  { id: "upper", label: "An uppercase letter", test: (p) => /\p{Lu}/u.test(p) },
  { id: "number", label: "A number", test: (p) => /[0-9]/.test(p) },
  { id: "symbol", label: "A symbol, such as ! @ # $ %", test: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
];

/** Why a new password is not allowed, or null when it follows every rule. */
export function passwordStrengthError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (password.length > PASSWORD_MAX_LENGTH) return `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  const missing = PASSWORD_RULES.filter((rule) => rule.id !== "length" && !rule.test(password)).map((rule) => rule.label.replace(/^An? /, "").replace(/, such as.*$/, "").toLowerCase());
  if (missing.length === 0) return null;
  return `Add ${missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`}. A password needs a lowercase letter, an uppercase letter, a number and a symbol.`;
}

export type ChangePasswordInput = { current: string; next: string; confirm: string };
export type ChangePasswordErrors = Partial<Record<keyof ChangePasswordInput, string>>;

/** Returns an error message per field; an empty object means the input is valid. */
export function validateChangePassword({ current, next, confirm }: ChangePasswordInput): ChangePasswordErrors {
  const errors: ChangePasswordErrors = {};
  if (!current) errors.current = "Enter your current password.";
  const weak = passwordStrengthError(next);
  if (weak) errors.next = weak;
  else if (current && next === current) errors.next = "Choose a password different from your current one.";
  if (!errors.next && next !== confirm) errors.confirm = "The two passwords don't match.";
  return errors;
}

/** Turns an auth-client failure into a message a person can act on. */
export function changePasswordErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  switch (error?.code) {
    case "INVALID_PASSWORD": return "Your current password is incorrect.";
    case "PASSWORD_TOO_SHORT": return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    case "PASSWORD_TOO_LONG": return `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
    case "PASSWORD_TOO_WEAK": return error?.message || "Choose a stronger password.";
    case "CREDENTIAL_ACCOUNT_NOT_FOUND": return "This account doesn't use a password to sign in.";
  }
  if (error?.status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (error?.status === 401) return "Your session has expired. Please sign in again.";
  return "We couldn't change your password. Please try again.";
}

export type SetPasswordInput = { next: string; confirm: string };
export type SetPasswordErrors = Partial<Record<keyof SetPasswordInput, string>>;

/** For people who signed up with Google and have no password yet. There is no "current password" to check. */
export function validateSetPassword({ next, confirm }: SetPasswordInput): SetPasswordErrors {
  const errors: SetPasswordErrors = {};
  const weak = passwordStrengthError(next);
  if (weak) errors.next = weak;
  else if (next !== confirm) errors.confirm = "The two passwords don't match.";
  return errors;
}
