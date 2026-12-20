import type { PolylinePoint as Point } from "@/lib/types";
import { MIN_TURN_RADIUS } from "@/lib/track/turns";

export function alignDraftPoint(
  raw: Point,
  snapped: Point,
  last: Point | undefined,
  ppm: number,
  enabled: boolean
) {
  const alignX = enabled && !!last && Math.abs(raw.x - last.x) * ppm <= 6;
  const alignY = enabled && !!last && Math.abs(raw.y - last.y) * ppm <= 6;
  return {
    x: alignX ? last!.x : snapped.x,
    y: alignY ? last!.y : snapped.y,
    z: last?.z ?? 0,
    alignX,
    alignY,
  };
}
export function draftRadius(distancePx: number, ppm: number, touch: boolean) {
  if (distancePx < (touch ? 8 : 4)) return undefined;
  return Math.min(
    100,
    Math.max(MIN_TURN_RADIUS, Math.round((distancePx / ppm) * 10) / 10)
  );
}
export function finishDraft(points: Point[], closed: boolean) {
  const last = points.at(-1);
  if (closed || !last?.turnRadius) return points;
  const next = points.slice();
  const end = { ...last };
  delete end.turnRadius;
  next[next.length - 1] = end;
  return next;
}
