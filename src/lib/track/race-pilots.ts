import { lapWork } from "./race-planning";
import type { RacePass } from "./race-playback";
import { MathUtils, type Vector3 } from "three";

// Closest approach of two moving spheres, including a crossing between ticks.
export function intersectsFlight(
  a: Vector3,
  b: Vector3,
  nextA: Vector3,
  nextB: Vector3,
  diameter: number
) {
  const gap = a.clone().sub(b);
  const delta = nextA.clone().sub(nextB).sub(gap);
  const t = MathUtils.clamp(-gap.dot(delta) / (delta.lengthSq() || 1), 0, 1);
  return gap.addScaledVector(delta, t).lengthSq() < diameter * diameter;
}

const profiles = [
  { drive: 1, corner: 1.07, boost: 0.19, reach: 3.1 },
  { drive: 1.035, corner: 0.96, boost: 0.24, reach: 3.6 },
  { drive: 0.99, corner: 1.1, boost: 0.21, reach: 4.2 },
  { drive: 1.02, corner: 1.02, boost: 0.23, reach: 3.8 },
];

// A fixed spatial tick keeps the race independent of playback FPS. Cache
// complete laps so a camera cut can anticipate a pass before it happens.
export function simulateTraffic(
  length: number,
  closed: boolean,
  paths: Vector3[][],
  costs: number[],
  travel: number[][]
) {
  const size = costs.length - 1;
  const step = length / size;
  const tick = step / 2;
  const diameter = Math.min(0.42, length * 0.055);
  const gapTicks = Math.max(
    1,
    Math.round(Math.min(1.12, Math.max(diameter * 1.7, length * 0.013)) / tick)
  );
  function cell(d: number) {
    return closed
      ? MathUtils.euclideanModulo(Math.floor(d / step), size)
      : MathUtils.clamp(Math.floor(d / step), 0, size);
  }
  function at(i: number, d: number) {
    const t = Math.max(0, d) / step;
    const j = cell(Math.max(0, d));
    return paths[i][j]
      .clone()
      .lerp(paths[i][Math.min(j + 1, size)], t - Math.floor(t));
  }
  function clear(i: number, j: number, d: number) {
    for (let k = 0; k <= 6; k++) {
      const n = cell(d + k * 0.72);
      if (paths[i][n].distanceToSquared(paths[j][n]) < (diameter + 0.035) ** 2)
        return false;
    }
    return true;
  }
  const initial = () =>
    profiles.map((_, i) => ({
      d: -i * gapTicks * tick,
      v: 1,
      charge: 1,
      target: -1,
    }));
  type State = ReturnType<typeof initial>;
  function* run(start: State, lap: number) {
    const pilots = start.map((p) => ({ ...p }));
    const samples = pilots.map((p) => [p.d]);
    const passes: RacePass[] = [];
    const finish = (lap + 1) * length;

    for (let frame = 1; frame <= size * 10; frame++) {
      if (frame % 48 === 0) yield;
      const order = pilots
        .map((_, i) => i)
        .sort((a, b) => pilots[b].d - pilots[a].d);
      const next = pilots.map((p) => p.d);
      const positions = pilots.map((p, i) => at(i, p.d));
      const projected = positions.slice();
      for (const [rank, i] of order.entries()) {
        const p = pilots[i];
        if (p.d < 0) {
          next[i] = Math.min(0, (frame - i * gapTicks) * tick);
          continue;
        }
        if (!closed && p.d >= finish) continue;
        const profile = profiles[i];
        const n = cell(p.d);
        const turn = costs[n] - 1;
        const free =
          MathUtils.lerp(profile.drive, profile.corner, turn) /
          (costs[n] * travel[i][n]);
        const opponent = order[rank - 1];
        const gap = rank ? pilots[opponent].d - p.d : Infinity;
        // Commit only if there is an exit. Hold the boost until clear, then
        // rebuild the reserve instead of immediately trading places again.
        if (
          p.target >= 0 &&
          (p.d - pilots[p.target].d > 1.3 ||
            p.charge <= 0 ||
            !clear(i, p.target, p.d))
        )
          p.target = -1;
        if (
          p.target < 0 &&
          gap < profile.reach &&
          p.charge > 0.63 &&
          free * (1 + profile.boost) > pilots[opponent].v &&
          clear(i, opponent, p.d)
        )
          p.target = opponent;
        const attacking = p.target >= 0;
        p.charge = MathUtils.clamp(
          p.charge + tick * (attacking ? -0.052 : 0.032),
          0,
          1
        );
        let desired =
          free *
          (1 +
            (attacking ? profile.boost : 0) +
            Math.min(0.16, Math.max(0, pilots[order[0]].d - p.d - 2) * 0.065));
        // Queue before a pinch point instead of squeezing into a closing gap.
        for (const j of order.slice(0, rank)) {
          const ahead = pilots[j];
          if (!closed && ahead.d >= finish) continue;
          // At crossovers the arc-length gap can be large despite a near
          // miss in 3D. Check a short preview before emergency braking.
          if (
            positions[i].distanceToSquared(positions[j]) < 4 &&
            intersectsFlight(
              positions[i],
              positions[j],
              at(i, p.d + 0.82 * p.v),
              at(j, ahead.d + 0.82 * ahead.v),
              diameter
            )
          ) {
            desired *= 0.48;
            p.target = -1;
          }
          if (ahead.d - p.d > 2.8) continue;
          if (!clear(i, j, p.d)) {
            desired = Math.min(
              desired,
              Math.max(0.15, ahead.v + (ahead.d - p.d - diameter - 0.42) * 0.45)
            );
          }
        }
        let v = MathUtils.lerp(
          p.v,
          desired,
          1 - Math.exp(-tick * (desired < p.v ? 1.4 : 0.7))
        );
        let dest = at(i, p.d + v * tick);
        for (const j of order.slice(0, rank)) {
          if (!closed && pilots[j].d >= finish) continue;
          if (
            intersectsFlight(
              positions[i],
              positions[j],
              dest,
              projected[j],
              diameter
            )
          ) {
            // Yield priority to the pilot ahead, even at a crossing on a
            // different part of the track. Never teleport a pilot backwards.
            v = 0;
            dest = positions[i];
            p.target = -1;
            break;
          }
        }
        next[i] = p.d + v * tick;
        projected[i] = dest;
        p.v = v;
      }
      for (const [rank, i] of order.entries()) {
        for (const j of order.slice(0, rank)) {
          if (next[i] > next[j] && next[i] <= finish)
            passes.push({
              progress: frame,
              distance: next[i],
              attacker: i,
              defender: j,
              lead: next[i] === Math.max(...next),
            });
        }
        pilots[i].d = next[i];
        samples[i].push(next[i]);
      }
      if ((closed ? Math.max(...next) : Math.min(...next)) >= finish) break;
    }
    const frames = samples[0].length - 1;
    for (const pass of passes) pass.progress /= frames;
    return { samples, frames, passes, pilots };
  }
  const first = lapWork(run(initial(), 0)).finish();
  let current = first;
  let number = 0;
  let next: ReturnType<typeof nextLap> | undefined;
  function nextLap() {
    return lapWork(run(current.pilots, number + 1));
  }
  function getLap(lap: number) {
    if (!lap) return first;
    // Looking ahead for camera shots must not evict the lap still on screen.
    if (lap === number + 1) return (next ??= nextLap()).finish();
    if (lap < number) {
      current = first;
      number = 0;
      next = undefined;
    }
    while (number < lap) {
      current = (next ?? nextLap()).finish();
      next = undefined;
      number++;
    }
    return current;
  }
  function prepareNextLap(lap: number, until: number) {
    if (number !== lap) {
      current = getLap(lap);
      number = lap;
      next = undefined;
    }
    return (next ??= nextLap()).advance(until);
  }
  function distance(fraction: number, index: number) {
    const lap = closed ? Math.floor(fraction) : 0;
    const { samples, frames } = getLap(lap);
    const t = (fraction - lap) * frames;
    const i = Math.min(frames - 1, Math.floor(t));
    const d = MathUtils.lerp(samples[index][i], samples[index][i + 1], t - i);
    if (d < -1e-8) return null;
    if (!closed && d > length && samples[index][i] >= length) return null;
    return Math.abs(d) < 1e-8 ? 0 : closed ? d : Math.min(length, d);
  }
  return {
    distance,
    prepareNextLap,
    passes: (lap: number) => getLap(lap).passes,
    startFraction: gapTicks / first.frames,
  };
}
