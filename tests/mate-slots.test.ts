import { describe, expect, it } from "bun:test";
import { clashesWithMateSession, type MateSlot } from "@/lib/mate-slots";

const H = 3_600_000;
const slot = (offeringId: string, startHour: number, hours = 1): MateSlot => ({ offeringId, start: startHour * H, end: (startHour + hours) * H });

describe("Academic Mate clashes", () => {
  it("clashes with an overlapping session for another course", () => {
    expect(clashesWithMateSession(slot("a", 10), [slot("b", 10)])).toBe(true);
    expect(clashesWithMateSession(slot("a", 10), [slot("b", 9, 2)])).toBe(true);
  });
  it("allows back-to-back sessions", () => {
    expect(clashesWithMateSession(slot("a", 10), [slot("b", 11)])).toBe(false);
    expect(clashesWithMateSession(slot("a", 10), [slot("b", 9)])).toBe(false);
  });
  it("allows a group session: same course, exact same start and end", () => {
    expect(clashesWithMateSession(slot("a", 10), [slot("a", 10)])).toBe(false);
  });
  it("does not allow a partial overlap within the same course", () => {
    expect(clashesWithMateSession(slot("a", 10), [slot("a", 10, 2)])).toBe(true);
    expect(clashesWithMateSession(slot("a", 10, 2), [slot("a", 11)])).toBe(true);
  });
  it("has no clash when nothing is booked", () => {
    expect(clashesWithMateSession(slot("a", 10), [])).toBe(false);
  });
});
