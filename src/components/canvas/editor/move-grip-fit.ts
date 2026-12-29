import type { MoveGripBlocker } from "@/store/obstacle-move";

type Point = { x: number; y: number };

/** Full size of the square hit area in CSS pixels. */
export const moveGripHitSize = (touch: boolean) => (touch ? 44 : 36);

/**
 * Finds what stops the move grip from having its own hit area. Overlapping
 * targets would make a press ambiguous, so the grip gives way.
 */
export function findMoveGripBlocker({
  center,
  frame,
  touch,
  shown,
  rim,
  rotateGrip,
  handles,
}: {
  /** Projected ground anchor. A depth over 1 is behind the camera. */
  center: Point & { z: number };
  frame: { width: number; height: number };
  touch: boolean;
  shown: boolean;
  /** Points along the projected rotation ring. */
  rim: Point[];
  rotateGrip: Point & { half: number };
  handles: (Point & { radius: number })[];
}): MoveGripBlocker | null {
  // Return a little later than you leave, so the grip never flickers.
  const need = moveGripHitSize(touch) / 2 + (shown ? 0 : 4);
  if (
    !(Math.abs(center.z) <= 1) ||
    center.x < need ||
    center.y < need ||
    center.x > frame.width - need ||
    center.y > frame.height - need
  )
    return "edge";

  const gap = (point: Point) =>
    Math.max(Math.abs(point.x - center.x), Math.abs(point.y - center.y));
  const rimReach = touch ? 13 : 8;
  if (
    gap(rotateGrip) < need + rotateGrip.half ||
    rim.some((point) => gap(point) < need + rimReach)
  )
    return "small";

  return handles.some(
    ({ x, y, radius }) =>
      Math.hypot(
        Math.max(0, Math.abs(x - center.x) - need),
        Math.max(0, Math.abs(y - center.y) - need)
      ) < radius
  )
    ? "crowded"
    : null;
}
