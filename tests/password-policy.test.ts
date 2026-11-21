import { describe, expect, it } from "bun:test";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_RULES, passwordStrengthError, validateChangePassword, validateSetPassword } from "@/lib/password-policy";

describe("password policy", () => {
  it("accepts a password that follows every rule", () => {
    expect(passwordStrengthError("Abcdef1!")).toBeNull();
    expect(passwordStrengthError("Abcdefgh1!xy")).toBeNull();
  });
  it("enforces the length limits, whatever they are set to", () => {
    // Built from the constants so changing the limits in lib/password-policy.ts cannot leave this test stale.
    const filler = (length: number) => "Ab1!" + "x".repeat(length - 4);
    expect(passwordStrengthError(filler(PASSWORD_MIN_LENGTH - 1))).toMatch(new RegExp(`at least ${PASSWORD_MIN_LENGTH}`));
    expect(passwordStrengthError(filler(PASSWORD_MIN_LENGTH))).toBeNull();
    expect(passwordStrengthError(filler(PASSWORD_MAX_LENGTH))).toBeNull();
    expect(passwordStrengthError(filler(PASSWORD_MAX_LENGTH + 1))).toMatch(new RegExp(`${PASSWORD_MAX_LENGTH} characters or fewer`));
  });
  it("names what is missing", () => {
    expect(passwordStrengthError("abcdefg1!")).toMatch(/uppercase letter/);
    expect(passwordStrengthError("ABCDEFG1!")).toMatch(/lowercase letter/);
    expect(passwordStrengthError("Abcdefgh!")).toMatch(/number/);
    expect(passwordStrengthError("Abcdefg12")).toMatch(/symbol/);
    expect(passwordStrengthError("abcdefgh")).toMatch(/uppercase letter, number and symbol/);
  });
  it("does not count a space as a symbol", () => {
    expect(passwordStrengthError("Abcdef1 ")).toMatch(/symbol/);
  });
  it("reports each rule for the checklist", () => {
    const met = (pw: string) => PASSWORD_RULES.filter((rule) => rule.test(pw)).map((rule) => rule.id);
    expect(met("")).toEqual([]);
    expect(met("Abcdef1!")).toEqual(["length", "lower", "upper", "number", "symbol"]);
  });
  it("applies to change and set password", () => {
    expect(validateChangePassword({ current: "old", next: "weakpass", confirm: "weakpass" }).next).toBeDefined();
    expect(validateChangePassword({ current: "old", next: "Abcdef1!", confirm: "Abcdef1!" })).toEqual({});
    expect(validateChangePassword({ current: "Abcdef1!", next: "Abcdef1!", confirm: "Abcdef1!" }).next).toMatch(/different/);
    expect(validateSetPassword({ next: "weakpass", confirm: "weakpass" }).next).toBeDefined();
    expect(validateSetPassword({ next: "Abcdef1!", confirm: "Abcdef1?" }).confirm).toBeDefined();
  });
});
