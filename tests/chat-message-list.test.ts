import { describe, expect, it } from "bun:test";
import { buildListItems, byTime, type ChatMessage } from "@/lib/chat/message-list";

const msg = (id: string, sender: string, iso: string): ChatMessage => ({ id, conversationId: "c", senderUserId: sender, body: id, createdAt: iso });

describe("chat message list", () => {
  const messages = [
    msg("1", "a", "2026-11-25T08:00:00Z"),
    msg("2", "a", "2026-11-25T08:01:00Z"),
    msg("3", "b", "2026-11-25T08:02:00Z"),
    msg("4", "a", "2026-11-26T08:00:00Z"),
  ];
  const items = buildListItems(messages, "a", "2026-11-26", "2026-11-25");

  it("adds a day heading for each new day, using Yesterday and Today", () => {
    const days = items.filter((item) => item.kind === "day").map((item) => (item.kind === "day" ? item.label : ""));
    expect(days).toEqual(["Yesterday", "Today"]);
  });

  it("marks where each sender's run starts and ends", () => {
    const rows = items.filter((item) => item.kind === "message");
    const shape = rows.map((item) => (item.kind === "message" ? [item.message.id, item.startsGroup, item.endsGroup, item.own] : []));
    expect(shape).toEqual([
      ["1", true, false, true],
      ["2", false, true, true],
      ["3", true, true, false],
      ["4", true, true, true],
    ]);
  });

  it("sorts by time and breaks ties by id", () => {
    const same = [msg("b", "a", "2026-11-25T08:00:00Z"), msg("a", "a", "2026-11-25T08:00:00Z"), msg("c", "a", "2026-11-25T07:00:00Z")];
    expect([...same].sort(byTime).map((m) => m.id)).toEqual(["c", "a", "b"]);
  });

  it("copes with no messages", () => {
    expect(buildListItems([], "a", "2026-11-26", "2026-11-25")).toEqual([]);
  });
});
