import { describe, expect, it } from "bun:test";
import { MESSAGE_EDIT_WINDOW_MS, checkMessageEdit, editTimeLeftMs } from "@/lib/message-edit-rules";

const sent = new Date("2026-11-25T10:00:00Z");
const base = { userId: "a", senderUserId: "a", createdAt: sent, now: sent.getTime() + 60_000, conversationClosed: false };

describe("message edit rules", () => {
  it("lets the sender edit inside the window", () => {
    expect(checkMessageEdit(base).ok).toBe(true);
    expect(checkMessageEdit({ ...base, now: sent.getTime() + MESSAGE_EDIT_WINDOW_MS }).ok).toBe(true);
  });

  it("refuses once the window has passed", () => {
    const result = checkMessageEdit({ ...base, now: sent.getTime() + MESSAGE_EDIT_WINDOW_MS + 1 });
    expect(result).toMatchObject({ ok: false, status: 409 });
  });

  it("refuses anyone but the sender", () => {
    expect(checkMessageEdit({ ...base, userId: "b" })).toMatchObject({ ok: false, status: 403 });
  });

  it("refuses while messaging is closed or paused", () => {
    expect(checkMessageEdit({ ...base, conversationClosed: true })).toMatchObject({ ok: false, status: 403 });
  });

  it("reports the time left, and zero for a bad date", () => {
    expect(editTimeLeftMs(sent.toISOString(), sent.getTime() + 60_000)).toBe(MESSAGE_EDIT_WINDOW_MS - 60_000);
    expect(editTimeLeftMs("nonsense", 0)).toBe(0);
  });
});
