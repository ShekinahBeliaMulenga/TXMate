import { describe, expect, test } from "bun:test";
import { REPLY_PREVIEW_LENGTH, parseReplyToId, replyPreviewText, toReplyRef } from "@/lib/chat/reply";

describe("reply helpers", () => {
  test("a quote is one line and is shortened with an ellipsis", () => {
    expect(replyPreviewText("a\n\n  b")).toBe("a b");
    const long = replyPreviewText("x".repeat(500));
    expect(long.length).toBe(REPLY_PREVIEW_LENGTH);
    expect(long.endsWith("\u2026")).toBe(true);
  });
  test("a missing original gives no reference", () => {
    expect(toReplyRef(null)).toBeNull();
    expect(toReplyRef({ id: "m1", senderUserId: "u1", body: "hello  there" })).toEqual({ id: "m1", senderUserId: "u1", body: "hello there" });
  });
  test("replyToId is optional, but never silently wrong", () => {
    expect(parseReplyToId(undefined)).toEqual({ ok: true, id: null });
    expect(parseReplyToId(null)).toEqual({ ok: true, id: null });
    expect(parseReplyToId(" abc ")).toEqual({ ok: true, id: "abc" });
    expect(parseReplyToId("")).toEqual({ ok: false });
    expect(parseReplyToId(12)).toEqual({ ok: false });
    expect(parseReplyToId("x".repeat(101))).toEqual({ ok: false });
  });
});
