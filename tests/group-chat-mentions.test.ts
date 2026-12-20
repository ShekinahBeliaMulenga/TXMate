import { describe, expect, test } from "bun:test";
import { activeMentionQuery, findMentions, splitMentions } from "@/lib/group-chat-mentions";
import { seenByFor } from "@/lib/group-chat-seen";
import { groupAnnouncementNoticeKey, groupMentionNoticeKey, groupNoticeKind } from "@/lib/group-chat-rules";

const people = [
  { userId: "u1", name: "Ayana" },
  { userId: "u2", name: "Yara J." },
  { userId: "u3", name: "Cecilia S. Mulenga" },
];

describe("findMentions", () => {
  test("finds whole @Name mentions, ignoring case, and skips the sender", () => {
    expect(findMentions("hi @ayana and @Yara J. please", people, "u3").sort()).toEqual(["u1", "u2"]);
    expect(findMentions("@Ayana", people, "u1")).toEqual([]);
  });
  test("does not match inside a longer word or an email", () => {
    expect(findMentions("@Ayanas", people, "x")).toEqual([]);
    expect(findMentions("mail me at tom@Ayana", people, "x")).toEqual([]);
  });
});

describe("splitMentions", () => {
  test("marks mentions and keeps the rest", () => {
    expect(splitMentions("hi @Ayana, ok", ["Ayana"])).toEqual([
      { text: "hi ", mention: false },
      { text: "@Ayana", mention: true },
      { text: ", ok", mention: false },
    ]);
  });
  test("returns the text unchanged when there is nothing to match", () => {
    expect(splitMentions("hello", [])).toEqual([{ text: "hello", mention: false }]);
    expect(splitMentions("", ["Ayana"])).toEqual([{ text: "", mention: false }]);
  });
  test("prefers the longest name", () => {
    expect(splitMentions("@Yara J. Mulenga", ["Yara J.", "Yara J. Mulenga"])).toEqual([{ text: "@Yara J. Mulenga", mention: true }]);
  });
});

describe("activeMentionQuery", () => {
  test("reads the text after the @ at the cursor", () => {
    expect(activeMentionQuery("hi @Ay", 6)).toEqual({ start: 3, query: "Ay" });
    expect(activeMentionQuery("hi @", 4)).toEqual({ start: 3, query: "" });
  });
  test("ignores an @ inside a word or after a line break", () => {
    expect(activeMentionQuery("a@b", 3)).toBeNull();
    expect(activeMentionQuery("hello", 5)).toBeNull();
    expect(activeMentionQuery("@a\nb", 4)).toBeNull();
  });
});

describe("seenByFor", () => {
  const members = [{ userId: "a" }, { userId: "b" }, { userId: "c" }];
  const message = { createdAt: "2026-01-01T10:00:00.000Z", senderUserId: "a" };
  test("counts people who opened the chat at or after the message", () => {
    const result = seenByFor(message, members, [
      { userId: "b", lastReadAt: "2026-01-01T10:00:00.000Z" },
      { userId: "c", lastReadAt: "2026-01-01T09:59:59.000Z" },
    ]);
    expect(result).toEqual({ seen: ["b"], unseen: ["c"] });
  });
  test("a member with no read mark has not seen it", () => {
    expect(seenByFor(message, members, [])).toEqual({ seen: [], unseen: ["b", "c"] });
  });
});

describe("notice rules", () => {
  test("announcement beats mention beats message", () => {
    expect(groupNoticeKind(true, true)).toBe("announcement");
    expect(groupNoticeKind(false, true)).toBe("mention");
    expect(groupNoticeKind(false, false)).toBe("message");
  });
  test("keys are per message and per person", () => {
    expect(groupAnnouncementNoticeKey("m1", "u1")).not.toBe(groupAnnouncementNoticeKey("m2", "u1"));
    expect(groupMentionNoticeKey("m1", "u1")).not.toBe(groupAnnouncementNoticeKey("m1", "u1"));
  });
});
