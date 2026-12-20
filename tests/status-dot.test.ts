import { describe, expect, it } from "bun:test";
import { STATUS_TONES, chatDotTone, conversationMessagingPaused, STATUS_TONE_CLASS, STATUS_TONE_LABEL, STATUS_TONE_MEANING, isStatusTone, mateStatusTone, studentStatusTone } from "@/lib/status-dot";
import { readFileSync } from "node:fs";

describe("status dot tones", () => {
  it("maps every student status", () => {
    expect(studentStatusTone("ACTIVE")).toBe("active");
    expect(studentStatusTone("COMPLETED")).toBe("awaiting");
    expect(studentStatusTone("GRADUATED")).toBe("graduate");
    expect(studentStatusTone("SUSPENDED")).toBe("suspended");
    expect(studentStatusTone("WITHDRAWN")).toBe("inactive");
    expect(studentStatusTone(null)).toBe("active");
    expect(studentStatusTone(undefined)).toBe("active");
  });

  it("lets an inactive or suspended mate profile override their studies", () => {
    expect(mateStatusTone("ACTIVE", "GRADUATED")).toBe("graduate");
    expect(mateStatusTone("ACTIVE", "COMPLETED")).toBe("awaiting");
    expect(mateStatusTone("ACTIVE", "ACTIVE")).toBe("active");
    expect(mateStatusTone("INACTIVE", "GRADUATED")).toBe("inactive");
    expect(mateStatusTone("SUSPENDED", "ACTIVE")).toBe("suspended");
    expect(mateStatusTone("ACTIVE", "WITHDRAWN")).toBe("inactive");
  });

  it("describes every tone, with a class that exists as a theme colour", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const tone of STATUS_TONES) {
      expect(STATUS_TONE_LABEL[tone].length).toBeGreaterThan(0);
      expect(STATUS_TONE_MEANING[tone].length).toBeGreaterThan(0);
      expect(STATUS_TONE_CLASS[tone]).toBe(`bg-status-${tone}`);
      expect(css).toContain(`--color-status-${tone}:`);
    }
  });

  it("recognises only real tones", () => {
    expect(isStatusTone("graduate")).toBe(true);
    expect(isStatusTone("purple")).toBe(false);
    expect(isStatusTone(null)).toBe(false);
  });
});

describe("chat dots", () => {
  it("show the paused colour while messaging is paused and the person's status otherwise", () => {
    expect(chatDotTone("active", true)).toBe("paused");
    expect(chatDotTone("graduate", true)).toBe("paused");
    expect(chatDotTone("graduate", false)).toBe("graduate");
  });

  it("treats a conversation as paused when messaging is off or the arrangement has ended", () => {
    expect(conversationMessagingPaused({ studentMessagingEnabled: true, arrangementStatus: "ACTIVE" })).toBe(false);
    expect(conversationMessagingPaused({ studentMessagingEnabled: true, arrangementStatus: "PENDING" })).toBe(false);
    expect(conversationMessagingPaused({ studentMessagingEnabled: false, arrangementStatus: "ACTIVE" })).toBe(true);
    for (const status of ["COMPLETED", "CANCELLED", "EXPIRED"]) expect(conversationMessagingPaused({ studentMessagingEnabled: true, arrangementStatus: status })).toBe(true);
  });
});
