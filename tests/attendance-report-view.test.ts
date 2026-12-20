import { describe, expect, test } from "bun:test";
import { buildSummaryView, type ReportSummaryFigures } from "../lib/attendance-report-view";

const base: ReportSummaryFigures = {
  total: 12, completed: 8, noShow: 1, cancelled: 2, cancelledByYou: 1, cancelledByOther: 1,
  needsReview: 1, noResponse: 0, awaiting: 0, upcoming: 3, rescheduled: 2,
  attendanceRate: 89, hoursCompleted: 10, courses: 3, people: 4,
  groupSessions: 5, oneOnOneSessions: 7, averageGroupSize: 3.5,
};

describe("buildSummaryView", () => {
  test("headline shows rate, sessions and hours", () => {
    const view = buildSummaryView(base, false);
    expect(view.headline.map((item) => item.value)).toEqual(["89%", "12", "10"]);
  });
  test("a missing rate shows a dash", () => {
    expect(buildSummaryView({ ...base, attendanceRate: null }, false).headline[0].value).toBe("-");
  });
  test("students see Academic Mates and no group row", () => {
    const view = buildSummaryView(base, false);
    expect(view.rows.some((row) => row.label === "Academic Mates")).toBe(true);
    expect(view.rows.some((row) => row.label === "Group sessions")).toBe(false);
  });
  test("mates see students, no-shows by students and a group row", () => {
    const view = buildSummaryView(base, true);
    expect(view.rows.map((row) => row.label)).toContain("Student no-shows");
    expect(view.rows.find((row) => row.label === "Group sessions")?.note).toBe("Average size 3.5");
  });
  test("unresolved adds review, no reply and awaiting", () => {
    const row = buildSummaryView({ ...base, needsReview: 1, noResponse: 2, awaiting: 3 }, false).rows.find((r) => r.label === "Unresolved");
    expect(row?.value).toBe("6");
  });
});
