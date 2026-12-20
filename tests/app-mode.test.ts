import { describe, expect, test } from "bun:test";
import { dashboardFor, modeForPath, sessionsForMode } from "@/lib/app-mode";

describe("modeForPath", () => {
  test("Academic Mate pages belong to the mate side", () => {
    for (const path of ["/student/academic-mate", "/student/academic-mate/dashboard", "/student/academic-mate/requests", "/student/academic-mate/offerings/new"]) expect(modeForPath(path)).toBe("MATE");
  });
  test("a mate's public profile opened by id is a student page, not a mate page", () => {
    expect(modeForPath("/student/academic-mate/3f2a-uuid")).toBeNull();
  });
  test("student pages belong to the student side", () => {
    for (const path of ["/student/dashboard", "/student/find-academic-mate", "/student/requests", "/student/repeating-courses"]) expect(modeForPath(path)).toBe("STUDENT");
  });
  test("shared pages follow the saved mode", () => {
    for (const path of ["/student/sessions", "/student/messages", "/student/reschedules", "/student/settings", "/student/sessions/abc/conversation"]) expect(modeForPath(path)).toBeNull();
  });
  test("a longer name that only starts with a page name is not that page", () => {
    expect(modeForPath("/student/requests-archive")).toBeNull();
  });
});

describe("dashboardFor and sessionsForMode", () => {
  test("each side has its own dashboard", () => {
    expect(dashboardFor("STUDENT")).toBe("/student/dashboard");
    expect(dashboardFor("MATE")).toBe("/student/academic-mate/dashboard");
  });
  test("sessions are split by the role the person has in them", () => {
    const sessions = [{ id: "a", viewerRole: "STUDENT" as const }, { id: "b", viewerRole: "ACADEMIC_MATE" as const }];
    expect(sessionsForMode(sessions, "STUDENT").map((s) => s.id)).toEqual(["a"]);
    expect(sessionsForMode(sessions, "MATE").map((s) => s.id)).toEqual(["b"]);
  });
});
