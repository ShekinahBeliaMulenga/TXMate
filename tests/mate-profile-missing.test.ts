import { describe, expect, test } from "bun:test";
import { isMateProfileMissing } from "../lib/client/mate-profile-missing";

describe("isMateProfileMissing", () => {
  test("recognises every message the Academic Mate routes use", () => {
    expect(isMateProfileMissing(404, "Academic Mate profile not found.")).toBe(true);
    expect(isMateProfileMissing(404, "Academic Mate profile not found. Become an Academic Mate first.")).toBe(true);
    expect(isMateProfileMissing(404, "You do not have an Academic Mate profile yet.")).toBe(true);
  });
  test("ignores other errors", () => {
    expect(isMateProfileMissing(500, "Academic Mate profile not found.")).toBe(false);
    expect(isMateProfileMissing(404, "Request not found or you are not authorised to manage it.")).toBe(false);
    expect(isMateProfileMissing(404, undefined)).toBe(false);
  });
});
