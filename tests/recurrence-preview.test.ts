import { describe, expect, it } from "bun:test";
import { recurrencePreview } from "@/lib/recurrence-preview";

describe("recurrencePreview", () => {
  it("gives the allowed range from the first session", () => {
    const preview = recurrencePreview({ firstDate: "2026-12-01", everyWeeks: 2, endsOn: "" });
    expect(preview.earliest).toBe("2026-12-15");
    expect(preview.latest).toBe("2027-12-01");
    expect(preview.sessions).toBeNull();
  });
  it("counts the first session and a last session on the end date", () => {
    expect(recurrencePreview({ firstDate: "2026-12-01", everyWeeks: 1, endsOn: "2026-12-08" }).sessions).toBe(2);
    expect(recurrencePreview({ firstDate: "2026-12-01", everyWeeks: 1, endsOn: "2026-12-28" }).sessions).toBe(4);
    expect(recurrencePreview({ firstDate: "2026-12-01", everyWeeks: 2, endsOn: "2026-12-28" }).sessions).toBe(2);
  });
  it("flags dates outside the range and gives no count", () => {
    expect(recurrencePreview({ firstDate: "2026-12-01", everyWeeks: 2, endsOn: "2026-12-10" })).toMatchObject({ outOfRange: true, sessions: null });
    expect(recurrencePreview({ firstDate: "2026-12-01", everyWeeks: 1, endsOn: "2028-01-01" }).outOfRange).toBe(true);
  });
});
