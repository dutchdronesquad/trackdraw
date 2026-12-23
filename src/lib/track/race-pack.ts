import type { Shape } from "../types";
import { MathUtils, type Vector3 } from "three";

// Build a distance-to-time table once per route. More time per metre in
// bends means the speed setting still represents the average over a lap.
export function planPack(
  length: number,
  closed: boolean,
  point: (distance: number) => Vector3,
  up: (fraction: number) => Vector3,
  shapes: readonly Shape[]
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
    const side = after
      .sub(before)
      .normalize()
      .cross(up(i / size));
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
  // Measure each actual line so the inside pilot gains on the outside
  // pilot in corners. Limit the effect near hairpins and normalize lap time.
  const clocks = [0, 1, 2].map((index) => {
    const times = [0];
    let last = position(0, index);
    for (let i = 1; i <= size; i++) {
      const next = position(i * step, index);
      const travel =
        index === 0
          ? 1
          : MathUtils.clamp(last.distanceTo(next) / step, 0.84, 1.16);
      times.push(
        times[i - 1] + (travel * (costsPerStep[i - 1] + costsPerStep[i])) / 2
      );
      last = next;
    }
    return times;
  });
  function distance(fraction: number, index: number) {
    const times = clocks[index];
    const lap = Math.floor(fraction);
    const phase = fraction - lap;
    // Orange attacks twice per lap, purple sustains a longer mid-lap
    // acceleration. Smooth, bounded gains keep the clock strictly increasing.
    const cycles = index === 1 ? 2 : 1;
    const gain =
      index === 0
        ? 0
        : Math.min(
            index === 1 ? 0.032 : 0.056,
            (index === 1 ? 3.5 : 5) / length
          );
    // On repeated laps alternate which pilot saves speed for the finish.
    // Carry the advantage through the timing gate, then ease it away. Never
    // wrap the camera or the trails when a challenger crosses before cyan.
    const sprint =
      closed && index > 0
        ? Math.min(0.032, 3.3 / length) *
          ((lap % 3 === index
            ? 1 - MathUtils.smootherstep(phase, 0, 0.28)
            : 0) +
            ((lap + 1) % 3 === index
              ? MathUtils.smootherstep(phase, 0.7, 1)
              : 0))
        : 0;
    const clock =
      phase + gain * Math.sin(Math.PI * cycles * phase) ** 2 + sprint;
    const time = (clock % 1) * times[size];
    let lo = 0,
      hi = size;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= time) lo = mid;
      else hi = mid;
    }
    return (
      (lap + Math.floor(clock)) * length +
      step * (lo + (time - times[lo]) / (times[hi] - times[lo]))
    );
  }
  function position(d: number, index: number) {
    const p = point(d);
    if (!index) return p;
    const fraction = closed
      ? MathUtils.euclideanModulo(d / length, 1)
      : MathUtils.clamp(d / length, 0, 1);
    const t = fraction * size;
    const i = Math.min(size - 1, Math.floor(t));
    const wave = Math.sin(fraction * Math.PI * 2 * (index === 1 ? 3 : 2));
    const scale = index === 1 ? 0.95 + 0.05 * wave : -0.95 + 0.05 * wave;
    p.addScaledVector(offsets[i], scale * (1 - (t - i))).addScaledVector(
      offsets[i + 1],
      scale * (t - i)
    );
    p.y = Math.max(0.1, p.y);
    return p;
  }
  return { distance, position };
}
