import { fitRaceLine } from "./flow-fit";
import type { Shape, PolylineShape } from "../types";
import { getPolyline2DDerived } from "./polyline-derived";
import { prepareFlow } from "./flow-edit";

type Obstacle = Extract<Shape, { kind: "flag" | "gate" | "ladder" }>;
type Hit = { id: string; at: number; direction: number };
export type PassageIssue =
  "approach" | "missing" | "extra" | "order" | "direction" | "side" | "close";

// Shapes are immutable. Reuse unchanged obstacle/line pairs across committed edits.
const cache = new WeakMap<
  PolylineShape,
  WeakMap<Obstacle, ReturnType<typeof measure>>
>();
function inspect(path: PolylineShape, obstacle: Obstacle) {
  let byShape = cache.get(path);
  if (!byShape) cache.set(path, (byShape = new WeakMap()));
  const hit = byShape.get(obstacle);
  if (hit) return hit;
  const result = measure(path, obstacle);
  byShape.set(obstacle, result);
  return result;
}
function measure(path: PolylineShape, obstacle: Obstacle) {
  const rows = getPolyline2DDerived(path).smoothSegmentPoints;
  const angle = (obstacle.rotation * Math.PI) / 180,
    u = Math.cos(angle),
    v = Math.sin(angle);
  const hits: Hit[] = [];
  let gap = Infinity,
    side = 0,
    at = 0,
    x = 0,
    y = 0;
  rows.forEach((row, i) => {
    for (let j = 1; j < row.length; j++) {
      const a = row[j - 1],
        b = row[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        px = obstacle.x - a.x,
        py = obstacle.y - a.y;
      if (obstacle.kind === "flag") {
        const t = Math.max(
          0,
          Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1))
        );
        const d = Math.hypot(dx * t - px, dy * t - py);
        if (d < gap) {
          gap = d;
          side = Math.sign(dx * py - dy * px);
          at = i + (j - 1 + t) / (row.length - 1);
          x = dx * t - px;
          y = dy * t - py;
        }
        continue;
      }
      // Half-open intersection avoids double counting hits exactly at a waypoint.
      const f = py * u - px * v,
        g = (py - dy) * u - (px - dx) * v;
      if (f > 0 === g > 0) continue;
      const t = f / (f - g),
        offset = (dx * t - px) * u + (dy * t - py) * v;
      if (Math.abs(offset) <= obstacle.width / 2)
        hits.push({
          id: obstacle.id,
          at: i + (j - 1 + t) / (row.length - 1),
          direction: Math.sign(f - g),
        });
    }
  });
  return { obstacle, hits, gap, side, at, x, y };
}
export function checkPassages(
  base: PolylineShape,
  path: PolylineShape,
  shapes: Shape[],
  margin: number
) {
  const issues = new Map<string, PassageIssue>();
  const before: Hit[] = [],
    after: Hit[] = [];
  const rows = shapes
    .filter(
      (o): o is Obstacle =>
        o.kind === "gate" || o.kind === "ladder" || o.kind === "flag"
    )
    .map((o) => {
      const a = inspect(base, o),
        b = path === base ? a : inspect(path, o);
      if (o.kind === "flag") {
        if (a.side !== b.side) issues.set(o.id, "side");
        else if (b.gap < margin) issues.set(o.id, "close");
      } else {
        before.push(...a.hits);
        after.push(...b.hits);
        if (a.hits.length !== b.hits.length)
          issues.set(o.id, b.hits.length < a.hits.length ? "missing" : "extra");
      }
      return b;
    });
  const sort = (a: Hit, b: Hit) => a.at - b.at;
  before.sort(sort);
  after.sort(sort);
  if (
    before.every((h) => !issues.has(h.id)) &&
    before.length === after.length
  ) {
    // A closed lap can start at any passage, even on a repeated gate.
    let offset = 0,
      best = Infinity;
    if (path.closed)
      after.forEach((h, k) => {
        if (h.id !== before[0].id) return;
        let score = 0;
        before.forEach((a, i) => {
          const b = after[(i + k) % after.length];
          score +=
            a.id !== b.id
              ? before.length + 1
              : Number(a.direction !== b.direction);
        });
        if (score < best) {
          best = score;
          offset = k;
        }
      });
    before.forEach((a, i) => {
      const b = after[(i + offset) % after.length];
      if (a.id !== b.id) issues.set(b.id, "order");
      else if (a.direction !== b.direction) issues.set(b.id, "direction");
    });
  }
  return { rows, issues, count: after.length };
}
export function clearFlags(
  path: PolylineShape,
  flags: Obstacle[],
  margin: number
) {
  let next = { ...path, points: fitRaceLine(path.points, path.closed) };
  for (const flag of flags) {
    if (flag.kind !== "flag") continue;
    for (let k = 0; k < 4; k++) {
      const { gap, at, x, y } = inspect(next, flag);
      if (gap >= margin || gap < 0.0001) break;
      const i = Math.round(at) % next.points.length,
        d = (margin - gap + 0.01) / gap;
      next = {
        ...next,
        points: prepareFlow(next, i, "point").apply(x * d, y * d),
      };
    }
  }
  return next.points;
}
