import { describe, expect, it } from "bun:test";
import { roundedAverage, tally } from "@/lib/admin/user-activity-math";

describe("user activity counts", () => {
  it("adds up groups into a total and a count for each status", () => {
    expect(tally([{ key: "COMPLETED", count: 4 }, { key: "CANCELLED", count: 2 }, { key: "NO_SHOW", count: 1 }])).toEqual({ total: 7, byKey: { COMPLETED: 4, CANCELLED: 2, NO_SHOW: 1 } });
  });

  it("is empty for nobody, and merges a repeated key", () => {
    expect(tally([])).toEqual({ total: 0, byKey: {} });
    expect(tally([{ key: "A", count: 1 }, { key: "A", count: 2 }])).toEqual({ total: 3, byKey: { A: 3 } });
  });
});

describe("average rating", () => {
  it("rounds to one decimal", () => {
    expect(roundedAverage(4.666, 3)).toBe(4.7);
    expect(roundedAverage(5, 1)).toBe(5);
  });

  it("is null when there are no reviews or the number is unusable", () => {
    expect(roundedAverage(null, 0)).toBeNull();
    expect(roundedAverage(0, 0)).toBeNull();
    expect(roundedAverage(undefined, 3)).toBeNull();
    expect(roundedAverage(Number.NaN, 3)).toBeNull();
  });
});
