import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import type { PolylineShape, Shape, StartFinishShape } from "../types";
import { POLYLINE_3D_HEIGHT_OFFSET } from "./constants";
import { startPads } from "./start-pads";
import type { Clearance } from "./race-obstacles";
import { intersectsFlight } from "./race-pilots";

// Negative distances are the one-time run from the grid to the lap seam.
// Never change the authored route or add the launch to subsequent laps.
export function planStart(
  line: PolylineShape,
  shapes: readonly Shape[],
  speed: number,
  position: (d: number, i: number) => Vector3,
  gap: number,
  lapDistance: (seconds: number, i: number) => number | null,
  clearance: Clearance
) {
  if (line.leadIn === null) return null;
  const join = position(0, 0);
  const pads = shapes.filter(
    (s): s is StartFinishShape => s.kind === "startfinish"
  );
  const id = line.leadIn?.padsId;
  const pad = id
    ? pads.find((p) => p.id === id)
    : pads.sort(
        (a, b) =>
          Math.hypot(a.x - join.x, a.y - join.z) -
          Math.hypot(b.x - join.x, b.y - join.z)
      )[0];
  if (!pad || pad.width < 1.8) return null;
  const { slots, axis, center, normal, heading } = startPads(pad);
  const length = join.distanceTo(center);
  if (
    !line.leadIn &&
    (length > Math.max(14, pad.width * 4) ||
      (!line.closed && length > pad.width))
  )
    return null;
  const via = (line.leadIn?.points.slice(1, -1) ?? []).map(
    (p) => new Vector3(p.x, (p.z ?? 0) + POLYLINE_3D_HEIGHT_OFFSET, p.y)
  );
  const grid = slots.map((_, i) => i);
  const rises = grid.map((i) => Math.max(0, position(0, i).y - join.y));
  // Lanes beside the line keep their order across the pads. The pilot in the
  // upper lane takes the outer pad, so nobody climbs through that lane.
  const order = [...grid].sort(
    (a, b) =>
      Number(rises[b] > 0.1) - Number(rises[a] > 0.1) ||
      position(0, a).sub(position(0, b)).dot(axis)
  );
  const paths = grid.map((i) => {
    const slot = slots[order.indexOf(i)].clone();
    slot.addScaledVector(normal, 0.035);
    const target = position(0, i);
    const lift = slot.clone();
    lift.addScaledVector(normal, 0.23);
    const offset = slot.clone().sub(center).setY(0);
    // The pilot in the upper lane climbs first, then slides in over the pack.
    const rise = rises[i];
    const upper = rise > 0.1;
    const turns = via.map((v, j) => {
      const turn = v
        .clone()
        .addScaledVector(offset, 1 - (j + 1) / (via.length + 1));
      turn.y += rise;
      return turn;
    });
    const middle = slot.clone().lerp(target, upper ? 0.15 : 0.52);
    middle.y = Math.max(0.43, upper ? target.y + 0.15 : middle.y);
    const points = [slot, lift, ...(turns.length ? turns : [middle]), target];
    return new CatmullRomCurve3(points);
  });
  const distance = Math.max(...paths.map((p) => p.getLength()));
  const duration = Math.max(0.65, distance / speed + 0.35);
  function point(d: number, i: number) {
    return paths[i].getPointAt(MathUtils.clamp(1 + d / distance, 0, 1));
  }
  function distanceAt(t: number, i: number, count: number) {
    const elapsed = t - (count === 1 ? 0 : i * gap);
    if (elapsed >= 0) return null;
    const u = MathUtils.clamp(1 + elapsed / duration, 0, 1);
    return (u * u * (2 - u) - 1) * distance;
  }
  // Reject obstructed approaches, including crossings between adjacent lanes.
  const last = grid.length - 1;
  const steps = Math.ceil((duration + last * gap) * Math.max(30, speed * 12));
  if (steps > 4096) return null;
  let previous = paths.map((p) => p.getPoint(0));
  for (let k = 0; k <= steps; k++) {
    const t = -duration + ((duration + last * gap) * k) / steps;
    const next = paths.map((_, i) => {
      const d = distanceAt(t, i, grid.length);
      return d === null ? position(lapDistance(t, i) ?? 0, i) : point(d, i);
    });
    for (const [i, p] of next.entries()) {
      if (clearance(p, undefined, pad.id) < 0.21) return null;
      for (let j = 0; j < i; j++)
        if (intersectsFlight(previous[i], previous[j], p, next[j], 0.42))
          return null;
    }
    previous = next;
  }
  // The line starts directly above the pads: a climb, not an approach.
  const vertical = paths.every((p, i) => rises[i] > 0.1 || p.getLength() < 2);
  return { duration, distance, vertical, point, distanceAt, normal, heading };
}
