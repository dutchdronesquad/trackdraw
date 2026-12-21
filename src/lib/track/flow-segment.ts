import type { PolylinePoint as Point } from "../types";

// Interior samples in the outgoing chord's local frame. Translation, rotation
// and uniform scaling of a route need no extra edits to its control data.
export const FLOW_STEPS = 36;
export function hasFlow(p: Point) {
  return (
    Array.isArray(p.flow) &&
    p.flow.length === 2 * (FLOW_STEPS - 1) &&
    p.flow.every(Number.isFinite)
  );
}
export function encodeFlow(a: Point, b: Point, row: Point[]) {
  const x = b.x - a.x,
    y = b.y - a.y,
    d = x * x + y * y;
  if (d < 1e-10) return undefined;
  const values: number[] = [];
  for (let k = 1; k < FLOW_STEPS; k++) {
    const dx = row[k].x - a.x,
      dy = row[k].y - a.y;
    values.push(
      Math.round(((dx * x + dy * y) / d) * 1e7) / 1e7,
      Math.round(((dy * x - dx * y) / d) * 1e7) / 1e7
    );
  }
  return values;
}
export function flowSample(a: Point, b: Point, t: number) {
  const pos = t * FLOW_STEPS,
    i = Math.min(Math.floor(pos), FLOW_STEPS - 1),
    f = pos - i;
  const get = (k: number, j: number) =>
    k === 0 ? 0 : k === FLOW_STEPS ? 1 - j : a.flow![2 * (k - 1) + j];
  const u = get(i, 0) * (1 - f) + get(i + 1, 0) * f,
    v = get(i, 1) * (1 - f) + get(i + 1, 1) * f;
  const x = b.x - a.x,
    y = b.y - a.y;
  return { x: a.x + x * u - y * v, y: a.y + y * u + x * v };
}
export function reverseFlow(points: Point[], closed = false) {
  return points.map((_, i) => {
    const j = points.length - 1 - i,
      point = { ...points[j] };
    const prev = points[j - 1] ?? (closed ? points.at(-1) : undefined);
    delete point.flow;
    const link = point.passage;
    if (link) {
      point.passage =
        link.mode === "left" || link.mode === "right"
          ? {
              ...link,
              mode: link.mode === "left" ? "right" : "left",
              heading: link.heading + Math.PI,
            }
          : { ...link, reverse: !link.reverse };
    }
    if (prev && hasFlow(prev)) {
      const values: number[] = [];
      for (let k = FLOW_STEPS - 2; k >= 0; k--)
        values.push(1 - prev.flow![k * 2], -prev.flow![k * 2 + 1]);
      point.flow = values;
    }
    return point;
  });
}
export function splitFlow(points: Point[], index: number, p: Point) {
  const a = points[index - 1],
    b = points[index] ?? points[0];
  if (!a || !b || !hasFlow(a)) return p;
  let at = 0,
    best = Infinity;
  // The pointer can land between samples. Project onto the rendered edge
  // so both halves meet at that position, including on the closing leg.
  let previous = a;
  for (let k = 1; k <= FLOW_STEPS; k++) {
    const q = flowSample(a, b, k / FLOW_STEPS);
    const dx = q.x - previous.x,
      dy = q.y - previous.y;
    const t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - previous.x) * dx + (p.y - previous.y) * dy) /
          (dx * dx + dy * dy || 1)
      )
    );
    const d = Math.hypot(previous.x + t * dx - p.x, previous.y + t * dy - p.y);
    if (d < best) {
      best = d;
      at = (k - 1 + t) / FLOW_STEPS;
    }
    previous = q;
  }
  const part = (from: number, to: number) =>
    Array.from({ length: FLOW_STEPS + 1 }, (_, k) =>
      flowSample(a, b, from + ((to - from) * k) / FLOW_STEPS)
    );
  const right = encodeFlow(p, b, part(at, 1));
  a.flow = encodeFlow(a, p, part(0, at));
  return { ...p, flow: right };
}
