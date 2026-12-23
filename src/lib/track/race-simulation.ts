import { POLYLINE_3D_HEIGHT_OFFSET } from "./constants";
import type { Clearance } from "./race-obstacles";
import { planPack } from "./race-pack";
import type { PolylineShape, Shape } from "../types";
import { createFpvFlightPath } from "./fpvCamera";

export const raceColors = ["#05eaff", "#ff7625", "#b864ff"];

export function createRace(
  line: PolylineShape,
  speed: number,
  shapes: readonly Shape[] = []
) {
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
  const lapTime = length / speed;

  let obscured: Clearance["obscured"] | undefined;
  let plan: ReturnType<typeof planPack> | undefined;
  function pack() {
    return (plan ??= planPack(length, closed, point, sampleUp, shapes));
  }
  function racerPoint(distance: number, index: number) {
    return !plan && index === 0
      ? point(distance)
      : pack().position(distance, index);
  }
  const span = Math.min(0.55, length / 10);
  function pose(distance: number, index = 0) {
    const sample = (d: number) => racerPoint(d, index);
    const position = sample(distance);
    const incoming = position
      .clone()
      .sub(sample(distance - span))
      .normalize();
    const outgoing = sample(distance + span)
      .sub(position)
      .normalize();
    const forward = sample(distance + span * 0.55)
      .sub(sample(distance - span * 0.55))
      .normalize();
    const up = sampleUp(distance / length);
    const bank = Math.atan(2.2 * incoming.cross(outgoing).dot(up));
    up.applyAxisAngle(forward, -bank);
    return { position, forward, up };
  }
  function distanceAt(seconds: number, index: number, count = 3) {
    if (seconds < 0 || (!closed && seconds > lapTime + 1e-8)) return null;
    if (count === 1) return seconds * speed;
    return pack().distance(seconds / lapTime, index);
  }
  return {
    shapes,
    get obscured() {
      return obscured;
    },
    source: "simulation" as const,
    prepare(clearance: Clearance) {
      obscured = clearance.obscured;
      plan = planPack(length, closed, point, sampleUp, shapes, clearance);
      return !plan.blocked;
    },
    racerPoint,
    get startGap() {
      return pack().startFraction * lapTime;
    },
    passes: (lap: number) => pack().passes(lap),
    curve: path.curve,
    point,
    pose,
    distanceAt,
    closed,
    length,
    duration: lapTime,
  };
}
export type Race = NonNullable<ReturnType<typeof createRace>>;
