import { describe, expect, it } from "bun:test";
import { REPLY_MAX, REPORT_TEXT_MAX, canReplyToReport, reportStatusLabel, validateReply, validateReport } from "@/lib/support-report-rules";

const good = { category: "TECHNICAL", title: "  The   calendar  won't load ", description: "When I open Sessions the page stays blank." };

describe("problem report rules", () => {
  it("accepts a good report and tidies the title", () => {
    const result = validateReport(good);
    expect(result.ok && result.value.title).toBe("The calendar won't load");
  });

  it("needs a known category, a real title and enough detail", () => {
    expect(validateReport({ ...good, category: "ADMIN_ONLY" }).ok).toBe(false);
    expect(validateReport({ ...good, title: " a " }).ok).toBe(false);
    expect(validateReport({ ...good, description: "too short" }).ok).toBe(false);
    expect(validateReport({ ...good, description: "x".repeat(REPORT_TEXT_MAX + 1) }).ok).toBe(false);
    expect(validateReport({ category: "OTHER", title: 5, description: {} }).ok).toBe(false);
  });

  it("validates replies", () => {
    expect(validateReply("  Thanks, it works now.  ")).toEqual({ ok: true, value: "Thanks, it works now." });
    expect(validateReply("   ").ok).toBe(false);
    expect(validateReply("x".repeat(REPLY_MAX + 1)).ok).toBe(false);
    expect(validateReply(undefined).ok).toBe(false);
  });

  it("allows follow-ups only while the report is still open", () => {
    expect(canReplyToReport("OPEN")).toBe(true);
    expect(canReplyToReport("IN_PROGRESS")).toBe(true);
    expect(canReplyToReport("RESOLVED")).toBe(false);
    expect(canReplyToReport("CLOSED")).toBe(false);
  });

  it("uses plain words for each status", () => {
    expect(reportStatusLabel("OPEN")).toBe("Received");
    expect(reportStatusLabel("RESOLVED")).toBe("Resolved");
  });
});
