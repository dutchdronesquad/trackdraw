import type { PolylinePoint as Point } from "../types";
import { encodeFlow, FLOW_STEPS, hasFlow } from "./flow-segment";
import { isTurn } from "./turns";

export function knotSteps(points: Point[]) {
  return points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    return Math.sqrt(Math.max(0.0005, Math.hypot(a.x - b.x, a.y - b.y)));
  });
}
type Axis = { v: number[]; a: number[] };
// Natural end conditions for an open line, periodic conditions for a lap.
// The tridiagonal system is strictly diagonally dominant.
function solve(p: number[], h: number[], loop: boolean): Axis {
  const n = p.length,
    a = p.map(() => 0);
  const slope = p.map((q, i) => (p[(i + 1) % n] - q) / h[i]);
  for (let pass = 0; pass < 32; pass++) {
    for (let i = loop ? 0 : 1; i < (loop ? n : n - 1); i++) {
      const j = (i + n - 1) % n,
        k = (i + 1) % n;
      a[i] =
        (6 * (slope[i] - slope[j]) - a[j] * h[j] - a[k] * h[i]) /
        (2 * (h[j] + h[i]));
    }
  }
  const v = p.map((_, i) =>
    !loop && i === n - 1
      ? slope[i - 1] + ((a[i - 1] + 2 * a[i]) * h[i - 1]) / 6
      : slope[i] - ((2 * a[i] + a[(i + 1) % n]) * h[i]) / 6
  );
  return { v, a };
}

// Position, velocity and acceleration at both ends determine a quintic.
export function quintic(d: number, u: number, v: number, b: number, e: number) {
  const r = d - u - b,
    f = v - u - 2 * b,
    g = e - b;
  return [
    0,
    u,
    b,
    10 * r - 4 * f + g,
    -15 * r + 7 * f - 2 * g,
    6 * r - 3 * f + g,
  ];
}
function evaluate(c: number[], t: number) {
  let p = 0,
    v = 0,
    a = 0;
  for (let k = 5; k >= 0; k--) {
    a = a * t + 2 * v;
    v = v * t + p;
    p = p * t + c[k];
  }
  return { p, v, a };
}
function score(x: number[], y: number[]) {
  let previous = 0,
    length = 0,
    peak = 0,
    variation = 0,
    px = 0,
    py = 0;
  for (let k = 0; k <= 32; k++) {
    const u = evaluate(x, k / 32),
      v = evaluate(y, k / 32),
      speed = Math.hypot(u.v, v.v);
    if (speed < 1e-7) return Infinity;
    const curvature = (u.v * v.a - v.v * u.a) / speed ** 3;
    if (k) variation += Math.abs(curvature - previous);
    length += Math.hypot(u.p - px, v.p - py);
    peak = Math.max(peak, Math.abs(curvature));
    previous = curvature;
    px = u.p;
    py = v.p;
  }
  return variation + 1.6 * peak + 0.6 * length;
}
export function fitRaceLine(points: Point[], closed = false) {
  const n = points.length;
  if (n < 3) return points;
  // Only fill missing legs. Existing samples may contain deliberate pulls.
  const needsCurve = (p: Point, i: number) =>
    (closed || i < n - 1) &&
    !hasFlow(p) &&
    !isTurn(p) &&
    !isTurn(points[(i + 1) % n]);
  if (!points.some(needsCurve)) return points;
  const h = knotSteps(points),
    x = solve(
      points.map((p) => p.x),
      h,
      closed
    ),
    y = solve(
      points.map((p) => p.y),
      h,
      closed
    );
  function coefficients(i: number, left: number, right: number) {
    const j = (i + 1) % n,
      d = h[i];
    function axis(data: Axis, key: "x" | "y") {
      return quintic(
        points[j][key] - points[i][key],
        data.v[i] * d * left,
        data.v[j] * d * right,
        (data.a[i] * d * d) / 2,
        (data.a[j] * d * d) / 2
      );
    }
    return [axis(x, "x"), axis(y, "y")] as const;
  }
  // Evaluate each tangent against unchanged neighbours to keep the result
  // independent of which waypoint happens to start a closed lap.
  const factors = points.map((_, i) => {
    if (!closed && (i === 0 || i === n - 1)) return 1;
    let best = Infinity,
      chosen = 1;
    for (const f of [1, 1.08, 1.16, 1.24, 1.32, 1.4, 1.48, 0.92, 0.84]) {
      const cost =
        score(...coefficients((i + n - 1) % n, 1, f)) +
        score(...coefficients(i, f, 1)) +
        1.2 * (f - 1) ** 2;
      if (cost < best) {
        best = cost;
        chosen = f;
      }
    }
    return chosen;
  });
  return points.map((p, i) => {
    if (!needsCurve(p, i)) return p;
    const j = (i + 1) % n,
      [a, b] = coefficients(i, factors[i], factors[j]);
    const row = Array.from({ length: FLOW_STEPS + 1 }, (_, k) => ({
      x: p.x + evaluate(a, k / FLOW_STEPS).p,
      y: p.y + evaluate(b, k / FLOW_STEPS).p,
    }));
    return { ...p, flow: encodeFlow(p, points[j], row) };
  });
}

// A resumed draft keeps its original prefix. If the end changes, the old
// closing leg no longer belongs to the last retained waypoint.
export function fitDraft(
  points: Point[],
  closed: boolean,
  source?: { points: Point[]; closed?: boolean } | null
) {
  if (!source) return fitRaceLine(points, closed);
  const previous = source.points;
  const shared = points.findIndex(
    (p, i) => p.x !== previous[i]?.x || p.y !== previous[i]?.y
  );
  const count = shared < 0 ? points.length : shared;
  if (
    count === points.length &&
    count === previous.length &&
    closed === !!source.closed
  )
    return points;
  if (count && points[count - 1].flow) {
    points = points.slice();
    points[count - 1] = { ...points[count - 1] };
    delete points[count - 1].flow;
  }
  return fitRaceLine(points, closed);
}
