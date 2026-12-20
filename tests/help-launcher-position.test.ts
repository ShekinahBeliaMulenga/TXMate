import { describe, expect, test } from "bun:test";
import { clampPoint, isDrag, parsePlacement, placementFromPoint, pointFromPlacement, readPlacement, writePlacement } from "../lib/help/launcher-position";

const viewport = { width: 400, height: 800 };
const insets = { top: 64, bottom: 80, side: 16 };
const size = 56;

describe("launcher position", () => {
  test("small movement is a tap, larger movement is a drag", () => {
    expect(isDrag(2, 3)).toBe(false);
    expect(isDrag(10, 0)).toBe(true);
  });
  test("clamps inside the margins", () => {
    expect(clampPoint({ x: -50, y: -50 }, viewport, size, insets)).toEqual({ x: 16, y: 64 });
    expect(clampPoint({ x: 999, y: 999 }, viewport, size, insets)).toEqual({ x: 400 - 56 - 16, y: 800 - 56 - 80 });
  });
  test("snaps to the nearer side", () => {
    expect(placementFromPoint({ x: 50, y: 300 }, viewport, size, insets).side).toBe("left");
    expect(placementFromPoint({ x: 300, y: 300 }, viewport, size, insets).side).toBe("right");
  });
  test("placement round-trips", () => {
    const placement = placementFromPoint({ x: 300, y: 400 }, viewport, size, insets);
    const point = pointFromPlacement(placement, viewport, size, insets);
    expect(point.x).toBe(400 - 56 - 16);
    expect(point.y).toBeCloseTo(400, 5);
  });
  test("a short screen does not push the button out of range", () => {
    const point = pointFromPlacement({ side: "right", yRatio: 1 }, { width: 400, height: 100 }, size, insets);
    expect(point.y).toBe(64);
  });
  test("bad stored values are ignored", () => {
    expect(parsePlacement(null)).toBeNull();
    expect(parsePlacement("nope")).toBeNull();
    expect(parsePlacement('{"side":"top","yRatio":0.5}')).toBeNull();
    expect(parsePlacement('{"side":"left","yRatio":"x"}')).toBeNull();
    expect(parsePlacement('{"side":"left","yRatio":5}')).toEqual({ side: "left", yRatio: 1 });
  });
  test("storage that throws is tolerated", () => {
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(readPlacement(broken)).toBeNull();
    expect(() => writePlacement(broken, { side: "left", yRatio: 0.2 })).not.toThrow();
  });
});
