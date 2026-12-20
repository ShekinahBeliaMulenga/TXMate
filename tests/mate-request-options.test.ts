import { describe, expect, it } from "bun:test";
import { allRequestedState, requestAction, requestDestination, requestStatusLabel, requestableOfferings } from "@/lib/mate-request-options";

describe("requestableOfferings", () => {
  const offerings = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("leaves out courses that already have an open request", () => {
    expect(requestableOfferings(offerings, { b: { status: "REQUESTED" } }).map((o) => o.id)).toEqual(["a", "c"]);
  });
  it("keeps everything when there are no requests", () => {
    expect(requestableOfferings(offerings, {})).toHaveLength(3);
  });
});

describe("requestAction", () => {
  it("covers every case of the main button", () => {
    expect(requestAction(0, 0)).toBe("none");
    expect(requestAction(3, 0)).toBe("all-requested");
    expect(requestAction(1, 1)).toBe("book-only-course");
    expect(requestAction(3, 1)).toBe("book-only-course");
    expect(requestAction(3, 2)).toBe("choose-course");
  });
});

describe("request wording and destinations", () => {
  it("shows the real status in one short word", () => {
    expect(requestStatusLabel("ACCEPTED")).toBe("Accepted");
    expect(requestStatusLabel("REQUESTED")).toBe("Pending");
  });
  it("sends a booked session to Sessions and everything else to My Requests", () => {
    expect(requestDestination({ status: "ACCEPTED", hasSession: true }).href).toBe("/student/sessions");
    expect(requestDestination({ status: "ACCEPTED", hasSession: false }).href).toBe("/student/requests");
    expect(requestDestination({ status: "REQUESTED", hasSession: false }).href).toBe("/student/requests");
  });
  it("says already booked only when every course is booked", () => {
    const booked = { status: "ACCEPTED", hasSession: true };
    expect(allRequestedState([booked, booked])).toEqual({ href: "/student/sessions", text: "Already booked" });
    expect(allRequestedState([booked, { status: "REQUESTED", hasSession: false }]).text).toBe("Requests sent");
    expect(allRequestedState([{ status: "REQUESTED", hasSession: false }]).text).toBe("Request sent");
  });
});
