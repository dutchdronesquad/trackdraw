type Point = { x: number; y: number };

/** Full size of the square hit area in CSS pixels. */
export const moveGripHitSize = (touch: boolean) => (touch ? 44 : 36);

type MoveGripScene = {
  /** Projected ground anchor. A depth over 1 is behind the camera. */
  center: Point & { z: number };
  frame: { width: number; height: number };
  touch: boolean;
  /** Points along the projected rotation ring. */
  rim: Point[];
  rotateGrip: Point & { half: number };
  handles: (Point & { radius: number })[];
  /** True when a panel lies over the hit area at this point. */
  isCovered?: (point: Point) => boolean;
};

const SPOTS = {
  center: { x: 0, y: 0 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  bottomLeft: { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
  bottomRight: { x: Math.SQRT1_2, y: Math.SQRT1_2 },
  bottom: { x: 0, y: 1 },
  top: { x: 0, y: -1 },
};
export type MoveGripSpot = keyof typeof SPOTS;

/** Beyond this distance the grip no longer reads as part of the obstacle. */
const MAX_REACH = 130;

/** Overlapping targets would make a press ambiguous. */
function hasRoom(
  { frame, touch, rim, rotateGrip, handles, isCovered }: MoveGripScene,
  at: Point,
  slack: number
) {
  const need = moveGripHitSize(touch) / 2 + slack;
  if (
    at.x < need ||
    at.y < need ||
    at.x > frame.width - need ||
    at.y > frame.height - need
  )
    return false;
  const gap = (point: Point) =>
    Math.max(Math.abs(point.x - at.x), Math.abs(point.y - at.y));
  const rimReach = touch ? 13 : 8;
  return (
    gap(rotateGrip) >= need + rotateGrip.half &&
    rim.every((point) => gap(point) >= need + rimReach) &&
    handles.every(
      ({ x, y, radius }) =>
        Math.hypot(
          Math.max(0, Math.abs(x - at.x) - need),
          Math.max(0, Math.abs(y - at.y) - need)
        ) >= radius
    ) &&
    !isCovered?.(at)
  );
}

/**
 * Puts the move grip in the centre of the ring, or beside the ring when the
 * obstacle is small on screen or another handle needs the centre.
 */
export function placeMoveGrip(
  scene: MoveGripScene,
  previous: MoveGripSpot | null
): (Point & { spot: MoveGripSpot }) | null {
  const { center, frame, rim, rotateGrip, touch } = scene;
  if (
    !(Math.abs(center.z) <= 1) ||
    center.x < 0 ||
    center.y < 0 ||
    center.x > frame.width ||
    center.y > frame.height
  )
    return null;

  const sides: MoveGripSpot[] =
    rotateGrip.x < center.x
      ? ["right", "left", "bottomRight", "bottomLeft"]
      : ["left", "right", "bottomLeft", "bottomRight"];
  const order: MoveGripSpot[] = ["center", ...sides, "bottom", "top"];
  // Stay on the same side while the camera turns.
  if (previous && previous !== "center")
    order.splice(1, 0, ...order.splice(order.indexOf(previous), 1));

  for (const spot of order) {
    const { x: dx, y: dy } = SPOTS[spot];
    const edge = Math.max(
      ...rim.map(({ x, y }) => (x - center.x) * dx + (y - center.y) * dy)
    );
    const reach =
      spot === "center"
        ? 0
        : edge +
          (moveGripHitSize(touch) / 2) * (Math.abs(dx) + Math.abs(dy)) +
          18;
    if (reach > MAX_REACH) continue;
    const at = { x: center.x + dx * reach, y: center.y + dy * reach };
    // Return a little later than you leave, so the grip never flickers.
    if (hasRoom(scene, at, spot === previous ? 0 : 4)) return { ...at, spot };
  }
  return null;
}
