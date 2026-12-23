import { fitRaceCorridor, type Clearance } from "./race-obstacles";
import { simulateTraffic } from "./race-pilots";
import type { Shape } from "../types";
import { MathUtils, type Vector3 } from "three";

// Build a distance-to-time table once per route. More time per metre in
// bends means the speed setting still represents the average over a lap.
export function planPack(
  length: number,
  closed: boolean,
  point: (distance: number) => Vector3,
  up: (fraction: number) => Vector3,
  shapes: readonly Shape[],
  clearance?: Clearance
) {
  const size = MathUtils.clamp(Math.ceil(length * 5), 128, 4096);
  const step = length / size;
  const span = Math.min(1.35, length / 12);
  const openings = shapes.flatMap((s) => {
    if (
      s.kind !== "gate" &&
      s.kind !== "divegate" &&
      s.kind !== "ladder" &&
      s.kind !== "tunnel"
    )
      return [];
    const width =
      s.kind === "divegate" ? Math.min(s.width, s.height ?? s.width) : s.width;
    return [
      {
        x: s.x,
        z: s.y,
        halfLength: s.kind === "tunnel" ? s.length / 2 : 0,
        clearance: Math.max(0, width / 2 - 0.25),
      },
    ];
  });
  const lanes: Vector3[] = [];
  const headings: Vector3[] = [];
  const costs: number[] = [];
  for (let i = 0; i <= size; i++) {
    const d = i * step;
    const center = point(d);
    const before = point(d - span);
    const after = point(d + span);
    const a = center.clone().sub(before).normalize();
    const b = after.clone().sub(center).normalize();
    const bend =
      closed || (i > 0 && i < size) ? Math.min(1, a.distanceTo(b) * 0.85) : 0;
    costs.push(1 + 0.98 * bend);
    // Transport the lateral axis through dives and rolls instead of flipping
    // left and right when the direction becomes vertical.
    const heading = after.sub(before).normalize();
    headings.push(heading);
    const side = heading.clone().cross(up(i / size));
    let width = Math.min(0.54, length * 0.024) * (1 - 0.29 * bend);
    // Ease back towards the authored line near small openings. This is a
    // conservative plan-view envelope, not a collision solver.
    for (const gate of openings) {
      if (gate.clearance >= width) continue;
      const dx = center.x - gate.x,
        dz = center.z - gate.z;
      const r = gate.halfLength + 3.5;
      if (dx * dx + dz * dz >= r * r) continue;
      const u = MathUtils.smoothstep(
        Math.hypot(dx, dz) - gate.halfLength,
        1.3,
        3.5
      );
      width = Math.min(width, MathUtils.lerp(gate.clearance, 0.54, u));
    }
    lanes.push(side.multiplyScalar(width));
  }
  const costsPerStep: number[] = [];
  const offsets: Vector3[] = [];
  const wrap = (i: number) =>
    closed ? (i + size) % size : MathUtils.clamp(i, 0, size);
  const windowSize = MathUtils.clamp(Math.round(1 / step), 1, 16);

  for (let i = 0; i <= size; i++) {
    const side = lanes[i].clone().setScalar(0);
    let cost = 0;
    for (let k = -windowSize; k <= windowSize; k++) {
      const weight = (windowSize + 1 - Math.abs(k)) / (windowSize + 1) ** 2;
      const j = wrap(i + k);
      side.addScaledVector(lanes[j], weight);
      cost += costs[j] * weight;
    }
    offsets.push(side);
    costsPerStep.push(cost);
  }
  const centers = offsets.map((_, i) => point(i * step));
  const blocked = clearance
    ? fitRaceCorridor(centers, offsets, step, closed, clearance)
    : false;
  // The fourth pilot flies above the line. The corridor limits travel in every
  // direction, so this lane has the same clearance as the ones beside it.
  const above = offsets.map((side, i) => {
    const rise = side.clone().cross(headings[i]);
    const room = Math.max(0, centers[i].y - 0.21);
    if (-rise.y > room) rise.multiplyScalar(room / -rise.y);
    return rise;
  });
  const lines = [
    null,
    { lane: offsets, side: 0.95, turns: 3 },
    { lane: offsets, side: -0.95, turns: 2 },
    { lane: above, side: 0.95, turns: 2 },
  ];
  const paths = lines.map((line) =>
    centers.map((p, i) => {
      if (!line) return p;
      const wave = Math.sin((i / size) * Math.PI * 2 * line.turns);
      return p.clone().addScaledVector(line.lane[i], line.side + wave * 0.05);
    })
  );
  const travel = paths.map((path, index) =>
    path.map((p, i) =>
      index === 0 || i === size
        ? 1
        : MathUtils.clamp(p.distanceTo(path[i + 1]) / step, 0.84, 1.16)
    )
  );
  const traffic = simulateTraffic(length, closed, paths, costsPerStep, travel);
  function position(d: number, index: number) {
    const fraction = closed
      ? MathUtils.euclideanModulo(d / length, 1)
      : MathUtils.clamp(d / length, 0, 1);
    const t = fraction * size;
    const i = Math.min(size - 1, Math.floor(t));
    return paths[index][i].clone().lerp(paths[index][i + 1], t - i);
  }
  return { ...traffic, position, blocked };
}
