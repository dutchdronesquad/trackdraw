import type { PolylinePoint as Point, PolylineShape } from "../types";
import { quintic, knotSteps, fitRaceLine } from "./flow-fit";
import { encodeFlow, FLOW_STEPS as N } from "./flow-segment";
import { smoothPolylinePointSegments } from "./geometry";
import { isTurn } from "./turns";

// Minimum integrated squared third derivative of a scalar displacement.
// Positions are fixed at every waypoint. Only the two ends of the window
// also have fixed first and second derivatives.
function coefficients(l: number[], r: number[], h: number) {
  const d = r[0] - l[0],
    u = l[1] * h,
    v = r[1] * h,
    b = (l[2] * h * h) / 2,
    e = (r[2] * h * h) / 2;
  const c = quintic(d, u, v, b, e);
  c[0] = l[0];
  return c;
}
type Edit = "line" | "point" | "grip";
function flowPlan(
  steps: number[],
  closed: boolean,
  i: number,
  kind: Edit,
  t: number
) {
  const n = steps.length,
    extra = kind === "line" ? 1 : 0;
  const span = Math.min(n, 6 + extra);
  const start = closed
    ? i - Math.floor((span - extra) / 2)
    : Math.max(0, i - 3);
  const end = closed ? start + span : Math.min(n - 1, i + extra + 3);
  const pieces: { id: number; a: number; b: number; h: number }[] = [],
    nodes = [[0, 0, 0]];
  for (let j = start; j < end; j++) {
    const id = (j + n) % n;
    const split = j === i && extra ? [0, t, 1] : [0, 1];
    for (let k = 1; k < split.length; k++) {
      const a = split[k - 1],
        b = split[k];
      pieces.push({ id, a, b, h: steps[id] * (b - a) });
      nodes.push([0, 0, 0]);
    }
  }
  const center = i - start + extra,
    axis = kind === "grip" ? 1 : 0;
  nodes[center][axis] = 1;
  const free: number[][] = [];
  nodes.forEach((v, k) => {
    if (k && k < nodes.length - 1)
      for (const f of [1, 2]) if (k !== center || f !== axis) free.push([k, f]);
  });
  // Three-point Gauss quadrature of jerk and a distance penalty.
  // The reference length scale is 9² / 20 metres.
  const matrix = free.map(() => Array<number>(free.length + 1).fill(0));
  pieces.forEach(({ h }, k) => {
    const co = coefficients(nodes[k], nodes[k + 1], h);
    const basis = free.map(([j, f]) => {
      const l = [0, 0, 0],
        r = [0, 0, 0];
      if (j === k) l[f] = 1;
      if (j === k + 1) r[f] = 1;
      return coefficients(l, r, h);
    });
    for (const [u, w] of [
      [0.5, 8],
      [0.5 - Math.sqrt(0.15), 5],
      [0.5 + Math.sqrt(0.15), 5],
    ]) {
      for (const jerk of [
        (c: number[]) => 6 * c[3] + 24 * u * c[4] + 60 * u * u * c[5],
        (c: number[]) =>
          c.reduceRight((x, y) => x * u + y, 0) *
          Math.pow((h * Math.sqrt(20)) / 9, 3) *
          (kind === "line" && pieces[k].id === i ? 0 : 14),
      ]) {
        const row = basis.map(jerk).concat(-jerk(co));
        matrix.forEach((line, m) => {
          for (let j = 0; j < line.length; j++)
            line[j] += (w * row[m] * row[j]) / h ** 5;
        });
      }
    }
  });
  for (let k = 0; k < free.length; k++) {
    const a = matrix[k],
      p = a[k];
    for (let j = k; j < a.length; j++) a[j] /= p;
    matrix.forEach((line, i) => {
      if (i === k) return;
      const f = line[k];
      for (let j = k; j < a.length; j++) line[j] -= f * a[j];
    });
  }
  free.forEach(([j, f], i) => (nodes[j][f] = matrix[i][free.length]));
  const weights: Record<number, number[]> = {};
  pieces.forEach(({ id, a, b, h }, k) => {
    const co = coefficients(nodes[k], nodes[k + 1], h),
      arr = (weights[id] ??= Array(N + 1).fill(0));
    for (let j = Math.round(a * N); j <= Math.round(b * N); j++) {
      const t = (j / N - a) / (b - a);
      arr[j] = j === 0 || j === N ? 0 : co.reduceRight((x, y) => x * t + y, 0);
    }
  });
  return weights;
}

// Solve once on pointer down. Every frame uses the same starting geometry.
export function prepareFlow(
  path: PolylineShape,
  index: number,
  kind: Edit,
  hit?: Point
) {
  const { closed = false } = path,
    points = fitRaceLine(path.points, closed),
    n = points.length,
    steps = knotSteps(points);
  const rows = smoothPolylinePointSegments(points, {
    closed,
    samplesPerSegment: N,
  });
  const prev = (index + n - 1) % n;
  const p = points[index];
  function sample(id: number, k: number) {
    const row = rows[id];
    if (row.length === N + 1) return row[k];
    const a = row[0],
      b = row.at(-1)!;
    return { x: a.x + ((b.x - a.x) * k) / N, y: a.y + ((b.y - a.y) * k) / N };
  }
  let at = N / 2,
    best = Infinity;
  if (hit)
    for (let k = 1; k < N; k++) {
      const q = sample(index, k),
        d = Math.hypot(q.x - hit.x, q.y - hit.y);
      if (d < best) {
        at = k;
        best = d;
      }
    }
  // Keep the grab under the pointer if the automatic fit shifts this leg.
  const anchor =
    hit && points[index] !== path.points[index] ? sample(index, at) : null;
  const weights = flowPlan(steps, closed, index, kind, at / N);
  const ids = Object.keys(weights)
    .map(Number)
    .filter((id) => !isTurn(points[id]) && !isTurn(points[(id + 1) % n]));
  const peak = Math.max(
    1e-8,
    ...ids.flatMap((id) => weights[id].map(Math.abs))
  );
  const left = rows[prev] ? sample(prev, N - 1) : p,
    right = rows[index] ? sample(index, 1) : p;
  const derivative = (key: "x" | "y") =>
    (N / 2) *
    ((p[key] - left[key]) / steps[prev] + (right[key] - p[key]) / steps[index]);
  const tangent = { x: derivative("x"), y: derivative("y") };
  function apply(dx: number, dy: number) {
    if (!dx && !dy) return path.points;
    if (hit && anchor) {
      dx += hit.x - anchor.x;
      dy += hit.y - anchor.y;
    }
    const next = points.slice();
    if (kind === "point") next[index] = { ...p, x: p.x + dx, y: p.y + dy };
    for (const id of ids) {
      const row = weights[id].map((w, k) => {
        const a = sample(id, k);
        return { x: a.x + w * dx, y: a.y + w * dy };
      });
      next[id] = {
        ...next[id],
        flow: encodeFlow(next[id], next[(id + 1) % n], row),
      };
    }
    return next;
  }
  return { apply, peak, tangent };
}
