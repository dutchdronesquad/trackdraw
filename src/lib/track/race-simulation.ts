import { planStart } from "./race-start";
import { POLYLINE_3D_HEIGHT_OFFSET } from "./constants";
import type { Clearance } from "./race-obstacles";
import { planPack } from "./race-pack";
import type { PolylineShape, Shape } from "../types";
import { getPolylineCurve3Derived } from "./polyline-derived-3d";
import { createFpvFlightPath } from "./fpvCamera";

export const raceColors = ["#05eaff", "#ff7625", "#b864ff", "#9dff4a"];

function validLine(line: PolylineShape) {
  return (
    line.points.length >= 2 &&
    line.points.every(
      (p) =>
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        Number.isFinite(p.z ?? 0)
    )
  );
}

// The picker only needs the cached lap curve. Computing bank, orientation
// and maneuver samples for every unselected line can block the first frame.
export function raceLineLength(line: PolylineShape) {
  if (!validLine(line)) return null;
  const length = getPolylineCurve3Derived(line, {
    seamless: line.closed,
    heightOffset: POLYLINE_3D_HEIGHT_OFFSET,
  })?.curve.getLength();
  return length !== undefined && length >= 1e-6 && Number.isFinite(length)
    ? length
    : null;
}

export function createRace(
  line: PolylineShape,
  speed: number,
  shapes: readonly Shape[] = []
) {
  if (!validLine(line)) return null;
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

  let takeoff: ReturnType<typeof planStart> = null;
  let obscured: Clearance["obscured"] | undefined;
  let plan: ReturnType<typeof planPack> | undefined;
  function pack() {
    return (plan ??= planPack(length, closed, point, sampleUp, shapes));
  }
  function racerPoint(distance: number, index: number) {
    if (distance < 0 && takeoff) return takeoff.point(distance, index);
    return !plan && index === 0
      ? point(distance)
      : pack().position(distance, index);
  }
  // Smooth attitude in metres along the path. Keep the centre position exact
  // so bank filtering never cuts through a gate or changes pilot separation.
  const span = Math.min(0.82, length / 10);
  function pose(
    distance: number,
    index = 0
  ): ReturnType<import("./race-playback").RacePlayback["pose"]> {
    // When the lap starts directly above the pads, climb vertically while
    // facing the first straight instead of pitching the frame upwards.
    const shortLift = takeoff?.vertical;
    const sample = (d: number) =>
      shortLift && d < 0 ? pack().position(d, index) : racerPoint(d, index);
    if (takeoff && shortLift && distance < 0) {
      const end = pose(0, index);
      const u = Math.min(1, -distance / takeoff.distance);
      return {
        position: racerPoint(distance, index),
        forward: end.forward.lerp(takeoff.heading, u).normalize(),
        up: end.up.lerp(takeoff.normal, u).normalize(),
      };
    }
    const position = sample(distance);
    const smooth = (d: number) =>
      sample(d)
        .multiplyScalar(0.5)
        .addScaledVector(sample(d - span * 0.42), 0.25)
        .addScaledVector(sample(d + span * 0.42), 0.25);
    const mid = smooth(distance);
    const before = smooth(distance - span),
      after = smooth(distance + span);
    const forward = after.clone().sub(before).normalize();
    const up = sampleUp(Math.max(0, distance) / length);
    const incoming = mid.clone().sub(before).normalize();
    const outgoing = after.clone().sub(mid).normalize();
    const bank = Math.atan(1.7 * incoming.cross(outgoing).dot(up));
    up.applyAxisAngle(forward, -bank);
    if (distance < 0 && takeoff) {
      const launch = distance + takeoff.distance;
      const rest = 1 - Math.min(1, launch / Math.min(1.25, takeoff.distance));
      forward.lerp(takeoff.heading, rest).normalize();
      up.lerp(takeoff.normal, rest).normalize();
    }
    return { position, forward, up };
  }
  function distanceAt(
    seconds: number,
    index: number,
    count = raceColors.length
  ) {
    if (seconds < 0 || (!closed && seconds > lapTime + 1e-8)) return null;
    if (count === 1) return seconds * speed;
    return pack().distance(seconds / lapTime, index);
  }
  return {
    shapes,
    get takeoff() {
      return takeoff;
    },
    get obscured() {
      return obscured;
    },
    source: "simulation" as const,
    prepare(clearance: Clearance) {
      obscured = clearance.obscured;
      plan = planPack(length, closed, point, sampleUp, shapes, clearance);
      takeoff = plan.blocked
        ? null
        : planStart(
            line,
            shapes,
            speed,
            plan.position,
            plan.startFraction * lapTime,
            distanceAt,
            clearance
          );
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
    prepareNextLap: (lap: number, until: number) =>
      pack().prepareNextLap(lap, until),
    closed,
    length,
    duration: lapTime,
  };
}
export type Race = NonNullable<ReturnType<typeof createRace>>;
