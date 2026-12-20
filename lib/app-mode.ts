/** Which side of TXMate a person is using: their own studies, or their work as an Academic Mate. */
export type AppMode = "STUDENT" | "MATE";

/** Pages that only make sense for one side. Everything else (Sessions, Messages, Settings and so on) follows the saved mode. */
const MATE_PATHS = [
  "/student/academic-mate/dashboard",
  "/student/academic-mate/requests",
  "/student/academic-mate/offerings",
  "/student/academic-mate/availability",
  "/student/academic-mate/verification",
  "/student/academic-mate/profile",
  "/student/academic-mate/edit",
];
const STUDENT_PATHS = ["/student/dashboard", "/student/find-academic-mate", "/student/requests", "/student/repeating-courses"];

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** The side a page belongs to, or null when it is shared. The page that lists a mate's public profile (/student/academic-mate/<id>) is a student page. */
export function modeForPath(pathname: string): AppMode | null {
  if (pathname === "/student/academic-mate" || MATE_PATHS.some((base) => under(pathname, base))) return "MATE";
  if (STUDENT_PATHS.some((base) => under(pathname, base))) return "STUDENT";
  return null;
}

export const dashboardFor = (mode: AppMode) => (mode === "MATE" ? "/student/academic-mate/dashboard" : "/student/dashboard");

/** Keeps the sessions this person has on the chosen side: as a student they book, as an Academic Mate they teach. */
export function sessionsForMode<T extends { viewerRole: "STUDENT" | "ACADEMIC_MATE" }>(sessions: T[], mode: AppMode): T[] {
  const role = mode === "MATE" ? "ACADEMIC_MATE" : "STUDENT";
  return sessions.filter((session) => session.viewerRole === role);
}

/** The cookie that remembers the mode, so the server can render the right side on the first paint. */
export const MODE_COOKIE = "txmate_mode";

export const parseMode = (value: string | null | undefined): AppMode => (value === "MATE" ? "MATE" : "STUDENT");
