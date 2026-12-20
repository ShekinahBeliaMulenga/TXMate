import { describe, expect, it } from "bun:test";
import { requestAnswerNotification, sessionBookedNotice } from "@/lib/request-notification";
import { safeInternalUrl } from "@/lib/notify";

const base = { userId: "u1", requestId: "r1", courseLabel: "MAT 201 · Discrete Mathematics" };

describe("request answer notice", () => {
  it("tells the student a request was declined, names the course and says what to do next", () => {
    const n = requestAnswerNotification({ ...base, answer: "DECLINED" });
    expect(n.type).toBe("REQUEST_DECLINED");
    expect(n.userId).toBe("u1");
    expect(n.title).toBe("Your Academic Mate declined your request");
    expect(n.body).toContain("MAT 201 · Discrete Mathematics");
    expect(n.body).toContain("another Academic Mate");
  });

  it("tells the student an older request was accepted without a booked session", () => {
    const n = requestAnswerNotification({ ...base, answer: "ACCEPTED_UNBOOKED" });
    expect(n.type).toBe("REQUEST_ACCEPTED");
    expect(n.body).toContain("booked separately");
  });

  it("names the Academic Mate when it is known", () => {
    const declined = requestAnswerNotification({ ...base, answer: "DECLINED", mateName: "Shekinah B. Mulenga" });
    expect(declined.title).toBe("Shekinah B. Mulenga declined your request");
    expect(declined.body.startsWith("Shekinah B. Mulenga declined")).toBe(true);
    const accepted = requestAnswerNotification({ ...base, answer: "ACCEPTED_UNBOOKED", mateName: "  Cecilia S. Mulenga " });
    expect(accepted.title).toBe("Cecilia S. Mulenga accepted your request");
  });

  it("is keyed by the request, so a retry cannot send it twice, and each answer has its own key", () => {
    const a = requestAnswerNotification({ ...base, answer: "DECLINED" });
    const b = requestAnswerNotification({ ...base, answer: "DECLINED" });
    const c = requestAnswerNotification({ ...base, answer: "ACCEPTED_UNBOOKED" });
    const d = requestAnswerNotification({ ...base, requestId: "r2", answer: "DECLINED" });
    expect(a.dedupeKey).toBe(b.dedupeKey);
    expect(a.dedupeKey).not.toBe(c.dedupeKey);
    expect(a.dedupeKey).not.toBe(d.dedupeKey);
  });

  it("opens an internal path", () => {
    const n = requestAnswerNotification({ ...base, answer: "DECLINED" });
    expect(n.url).toBe("/student/requests");
    expect(safeInternalUrl(n.url)).toBe(n.url);
  });
});

describe("session booked notice", () => {
  const start = new Date("2026-12-21T08:00:00Z");
  const end = new Date("2026-12-21T09:00:00Z");

  it("names the mate, the course and the time for a one-time session", () => {
    const n = sessionBookedNotice({ mateName: "Yara J.", courseLabel: base.courseLabel, start, end, recurring: false, extraSessions: 0 });
    expect(n.title).toBe("Yara J. accepted your request");
    expect(n.body).toContain("MAT 201 · Discrete Mathematics");
    expect(n.body).toContain("10:00");
    expect(n.body).toContain("11:00");
    expect(n.body).toContain("message Yara J.");
  });

  it("says how many more sessions a weekly arrangement booked", () => {
    const some = sessionBookedNotice({ mateName: "Yara J.", courseLabel: base.courseLabel, start, end, recurring: true, extraSessions: 3 });
    expect(some.title).toBe("Yara J. accepted your weekly arrangement");
    expect(some.body).toContain("3 more sessions are booked");
    const one = sessionBookedNotice({ mateName: "Yara J.", courseLabel: base.courseLabel, start, end, recurring: true, extraSessions: 1 });
    expect(one.body).toContain("1 more session is booked");
    const none = sessionBookedNotice({ mateName: "Yara J.", courseLabel: base.courseLabel, start, end, recurring: true, extraSessions: 0 });
    expect(none.body).not.toContain("more session");
  });

  it("falls back to a plain name when the mate's name is empty", () => {
    expect(sessionBookedNotice({ mateName: " ", courseLabel: "X", start, end, recurring: false, extraSessions: 0 }).title).toBe("Your Academic Mate accepted your request");
  });
});
