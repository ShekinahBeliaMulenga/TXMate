import { describe, expect, test } from "bun:test";
import {
  checkGroupPost, groupChatIsOpen, groupChatNoticeKey, messagePreview, shouldSuggestGroupChat, startChatBlockedReason,
  GROUP_MESSAGE_MAX_LENGTH, cleanGroupBody, groupWritingClosedFor,
} from "../lib/group-chat-rules";

describe("group chat is open", () => {
  test("open while any session is scheduled or in progress", () => {
    expect(groupChatIsOpen(["COMPLETED", "SCHEDULED"])).toBe(true);
    expect(groupChatIsOpen(["IN_PROGRESS"])).toBe(true);
  });
  test("closed once every session is finished, cancelled or has no live status", () => {
    expect(groupChatIsOpen(["COMPLETED", "CANCELLED", "NO_SHOW", "DISPUTED"])).toBe(false);
    expect(groupChatIsOpen([])).toBe(false);
  });
});

describe("starting a chat", () => {
  test("is suggested for an open group with two or more students and no chat", () => {
    expect(shouldSuggestGroupChat({ hasChat: false, liveStudents: 2, open: true })).toBe(true);
  });
  test("is not suggested for one student, an existing chat or a finished group", () => {
    expect(startChatBlockedReason({ hasChat: false, liveStudents: 1, open: true })).toMatch(/at least 2/);
    expect(startChatBlockedReason({ hasChat: true, liveStudents: 3, open: true })).toMatch(/already has/);
    expect(startChatBlockedReason({ hasChat: false, liveStudents: 3, open: false })).toMatch(/finished/);
  });
});

describe("posting", () => {
  const base = { role: "STUDENT" as const, open: true, studentsCanPost: true, announcement: false, body: "  hello  " };
  test("trims the text", () => {
    expect(checkGroupPost(base)).toEqual({ ok: true, body: "hello" });
  });
  test("rejects empty and over-long messages", () => {
    expect(checkGroupPost({ ...base, body: "   " })).toMatchObject({ ok: false, status: 400 });
    expect(checkGroupPost({ ...base, body: "a".repeat(GROUP_MESSAGE_MAX_LENGTH + 1) })).toMatchObject({ ok: false, status: 400 });
  });
  test("nobody posts once the chat is closed", () => {
    expect(checkGroupPost({ ...base, open: false })).toMatchObject({ ok: false, status: 409 });
    expect(checkGroupPost({ ...base, role: "ACADEMIC_MATE", open: false })).toMatchObject({ ok: false, status: 409 });
  });
  test("students cannot post when the mate limited the chat, but the mate can", () => {
    expect(checkGroupPost({ ...base, studentsCanPost: false })).toMatchObject({ ok: false, status: 403 });
    expect(checkGroupPost({ ...base, role: "ACADEMIC_MATE", studentsCanPost: false }).ok).toBe(true);
  });
  test("only the mate posts announcements", () => {
    expect(checkGroupPost({ ...base, announcement: true })).toMatchObject({ ok: false, status: 403 });
    expect(checkGroupPost({ ...base, role: "ACADEMIC_MATE", announcement: true }).ok).toBe(true);
  });
});

describe("notice key and preview", () => {
  test("is stable within an unread stretch and changes after the chat is opened", () => {
    const a = groupChatNoticeKey("c", "u", null);
    expect(a).toBe(groupChatNoticeKey("c", "u", null));
    expect(groupChatNoticeKey("c", "u", new Date(5))).not.toBe(a);
  });
  test("preview is one line and shortened", () => {
    expect(messagePreview("a\n\n b")).toBe("a b");
    expect(messagePreview("x".repeat(200)).length).toBe(120);
  });
});

describe("editing shares the sending rules", () => {
  test("the same text rules apply to an edit", () => {
    expect(cleanGroupBody("  hi ")).toEqual({ ok: true, body: "hi" });
    expect(cleanGroupBody("  ")).toMatchObject({ ok: false, status: 400 });
    expect(cleanGroupBody("a".repeat(GROUP_MESSAGE_MAX_LENGTH + 1))).toMatchObject({ ok: false });
  });
  test("writing is closed for everyone when the chat is closed, and for students when limited", () => {
    expect(groupWritingClosedFor({ role: "STUDENT", open: false, studentsCanPost: true })).toBe(true);
    expect(groupWritingClosedFor({ role: "ACADEMIC_MATE", open: false, studentsCanPost: true })).toBe(true);
    expect(groupWritingClosedFor({ role: "STUDENT", open: true, studentsCanPost: false })).toBe(true);
    expect(groupWritingClosedFor({ role: "ACADEMIC_MATE", open: true, studentsCanPost: false })).toBe(false);
    expect(groupWritingClosedFor({ role: "STUDENT", open: true, studentsCanPost: true })).toBe(false);
  });
});
