import { POLYLINE_3D_HEIGHT_OFFSET } from "./constants";
import type { PolylineShape } from "../types";
import { createFpvFlightPath } from "./fpvCamera";

export const raceColors = ["#05eaff", "#ff7625", "#b864ff"];

export function createRace(line: PolylineShape, speed: number) {
  if (
    line.points.length < 2 ||
    !line.points.every(
      (p) =>
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        Number.isFinite(p.z ?? 0)
    )
  )
    return null;
  const path = createFpvFlightPath(line, {
    lapOnly: true,
    heightOffset: POLYLINE_3D_HEIGHT_OFFSET,
  });
  if (!path || !(speed > 0) || !Number.isFinite(speed)) return null;
  const { length, closed, samplePoint, sampleUp } = path;
  // FPV adds camera clearance. The drone itself passes through authored heights.
  function point(distance: number) {
    return samplePoint(distance / length);
  }
  const startGap = Math.min(0.42, length / (speed * 4));
  const span = Math.min(0.55, length / 10);
  function pose(distance: number) {
    const position = point(distance);
    const incoming = position
      .clone()
      .sub(point(distance - span))
      .normalize();
    const outgoing = point(distance + span)
      .sub(position)
      .normalize();
    const forward = point(distance + span * 0.2)
      .sub(point(distance - span * 0.2))
      .normalize();
    const up = sampleUp(distance / length);
    const bank = Math.atan(2.2 * incoming.cross(outgoing).dot(up));
    up.applyAxisAngle(forward, -bank);
    return { position, forward, up };
  }
  function distanceAt(seconds: number, index: number) {
    const distance = (seconds - index * startGap) * speed;
    if (distance < 0 || (!closed && distance > length + 1e-8)) return null;
    return distance;
  }
  return {
    curve: path.curve,
    point,
    pose,
    distanceAt,
    closed,
    length,
    duration: (count: number) =>
      length / speed + (closed ? 0 : (count - 1) * startGap),
  };
}
export type Race = NonNullable<ReturnType<typeof createRace>>;
