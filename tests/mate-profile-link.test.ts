import { describe, expect, test } from "bun:test";
import { mateProfileHref } from "../lib/mate-profile-link";

const open = { id: "m 1", status: "ACTIVE", verificationStatus: "VERIFIED", profileVisibility: "PUBLIC" };

describe("mateProfileHref", () => {
  test("links an active, verified, visible profile", () => {
    expect(mateProfileHref(open)).toBe("/student/academic-mate/m%201");
    expect(mateProfileHref({ ...open, profileVisibility: "MEMBERS_ONLY" })).toBe("/student/academic-mate/m%201");
  });
  test("does not link a profile that is private, unverified or not active", () => {
    expect(mateProfileHref({ ...open, profileVisibility: "PRIVATE" })).toBeNull();
    expect(mateProfileHref({ ...open, verificationStatus: "PENDING" })).toBeNull();
    expect(mateProfileHref({ ...open, status: "SUSPENDED" })).toBeNull();
  });
});
