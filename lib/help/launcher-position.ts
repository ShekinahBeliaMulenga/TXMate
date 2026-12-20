/**
 * Where Sheks's button sits when the person has moved it. The position is kept as a side of the screen plus how far
 * down the usable height it is, so it stays sensible after a rotation or a resize.
 */

export type Side = "left" | "right";
export type Placement = { side: Side; yRatio: number };
export type Point = { x: number; y: number };
export type Viewport = { width: number; height: number };
export type Insets = { top: number; bottom: number; side: number };

/** Finger or pointer movement below this many pixels is a tap, not a drag. */
export const DRAG_THRESHOLD_PX = 6;

export const STORAGE_KEY = "txmate-sheks-position";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

export function isDrag(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > DRAG_THRESHOLD_PX;
}

/** Keeps the whole button on screen, inside the margins. */
export function clampPoint(point: Point, viewport: Viewport, size: number, insets: Insets): Point {
  return {
    x: clamp(point.x, insets.side, viewport.width - size - insets.side),
    y: clamp(point.y, insets.top, viewport.height - size - insets.bottom),
  };
}

/** The button rests against the nearer side of the screen, like a picture-in-picture window. */
export function placementFromPoint(point: Point, viewport: Viewport, size: number, insets: Insets): Placement {
  const clamped = clampPoint(point, viewport, size, insets);
  const range = viewport.height - size - insets.bottom - insets.top;
  return {
    side: clamped.x + size / 2 < viewport.width / 2 ? "left" : "right",
    yRatio: range > 0 ? (clamped.y - insets.top) / range : 0,
  };
}

export function pointFromPlacement(placement: Placement, viewport: Viewport, size: number, insets: Insets): Point {
  const range = Math.max(0, viewport.height - size - insets.bottom - insets.top);
  return {
    x: placement.side === "left" ? insets.side : viewport.width - size - insets.side,
    y: insets.top + clamp(placement.yRatio, 0, 1) * range,
  };
}

export function parsePlacement(raw: string | null): Placement | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { side, yRatio } = value as { side?: unknown; yRatio?: unknown };
    if ((side !== "left" && side !== "right") || typeof yRatio !== "number" || !Number.isFinite(yRatio)) return null;
    return { side, yRatio: clamp(yRatio, 0, 1) };
  } catch {
    return null;
  }
}

export function readPlacement(storage: Pick<Storage, "getItem"> | null): Placement | null {
  try {
    return parsePlacement(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return null;
  }
}

export function writePlacement(storage: Pick<Storage, "setItem"> | null, placement: Placement): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(placement));
  } catch {
    // Storage can be blocked. The button then simply returns to its usual place next visit.
  }
}
