import { describe, expect, it } from "bun:test";
import { dayKey, formatClock, parseDateTimeLocal, toDateTimeLocalValue, zoneFormat } from "@/lib/chat/time";

describe("chat time helpers (Zambian time)", () => {
  it("shows the clock and day in Lusaka, two hours ahead of UTC", () => {
    expect(formatClock("2026-11-25T08:05:00Z")).toMatch(/^10:05/); // the locale decides 12 or 24 hours
    expect(dayKey(new Date("2026-11-25T23:30:00Z"))).toBe("2026-11-26");
    expect(formatClock("nonsense")).toBe("");
  });

  it("turns a local date and time into UTC and back", () => {
    const parsed = parseDateTimeLocal("2026-11-25T10:00");
    expect(parsed?.toISOString()).toBe("2026-11-25T08:00:00.000Z");
    expect(toDateTimeLocalValue(parsed!)).toBe("2026-11-25T10:00");
  });

  it("refuses impossible dates and times", () => {
    expect(parseDateTimeLocal("2026-13-01T10:00")).toBeNull();
    expect(parseDateTimeLocal("2026-11-25T25:00")).toBeNull();
    expect(parseDateTimeLocal("garbage")).toBeNull();
  });

  it("falls back to Lusaka for an unknown time zone instead of throwing", () => {
    expect(zoneFormat("2026-11-25T08:05:00Z", "Not/AZone", "time")).toMatch(/^10:05/);
    expect(zoneFormat("bad", "Africa/Lusaka", "time")).toBe("");
  });
});
