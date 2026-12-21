import type {
  PolylinePoint as Point,
  PolylineShape,
  TrackDesign,
} from "../types";
import { getPolylineSegment3DPoints } from "./geometry";
import { POLYLINE_3D_HEIGHT_OFFSET as tube } from "./constants";
import { openings, isPassageTarget, attachPassage } from "./passages";
import type { Visit } from "./route-refinement";

type Sample = { x: number; y: number; z: number };
export function direction(p: Point) {
  const link = p.passage!;
  const sign = link.reverse ? -1 : 1;
  return {
    x: Math.cos(link.heading) * Math.cos(link.pitch) * sign,
    y: Math.sin(link.heading) * Math.cos(link.pitch) * sign,
    z: Math.sin(link.pitch) * sign,
  };
}

function step(a: Sample, b: Sample) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z;
  const length = Math.hypot(x, y, z);
  const scale = length ? 1 / length : 0;
  return { x: x * scale, y: y * scale, z: z * scale, length };
}
type Vector = Pick<Sample, "x" | "y" | "z">;
function dot(a: Vector, b: Vector) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function bend(a: Vector, b: Vector) {
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
}

// Evaluate the same sampled curve that will be saved. Penalise sharp
// changes per metre, not per control point or per screen pixel.
export function assessLeg(row: Sample[], a: Point, b: Point) {
  let cost = 0,
    previous = a.passage ? direction(a) : undefined;
  for (let k = 1; k < row.length; k++) {
    const delta = step(row[k - 1], row[k]);
    if (!delta.length) continue;
    cost += delta.length * 0.08;
    if (previous)
      cost += (1 - dot(previous, delta)) / Math.max(0.04, delta.length);
    if (row[k].z < -tube + 0.1) cost += 100;
    previous = delta;
  }
  if (previous && b.passage) cost += 10 * (1 - dot(previous, direction(b)));
  return cost;
}

export type ReviewReason =
  | "direction"
  | "opening"
  | "ground"
  | "flag"
  | "crossing"
  | "turn"
  | "unsupported";
const margin = 0.1;
export function reviewCurve(
  design: TrackDesign,
  path: PolylineShape,
  visits: Visit[],
  expired = () => false
) {
  const rows = getPolylineSegment3DPoints(path.points, {
    closed: path.closed,
    samplesPerSegment: 18,
  });
  if (!visits.length || !rows.length) return "conflict" as const;
  const issues = new Map<string, ReviewReason>();
  const expected = new Map<number, Visit>();
  let length = 0,
    maxTurn = 0,
    maxSlopeChange = 0,
    minHeight = Infinity;
  let previous: Vector | undefined, first: Vector | undefined;
  let current = visits[0].key;
  const compare = (a: Vector, b: Vector) => {
    if (dot(a, b) < 0.25 && !issues.has(current)) issues.set(current, "turn");
    maxTurn = Math.max(maxTurn, bend(a, b));
    maxSlopeChange = Math.max(
      maxSlopeChange,
      Math.abs(Math.asin(a.z) - Math.asin(b.z))
    );
  };
  for (const v of visits) {
    expected.set(v.slot, v);
    const passage = v.point.passage;
    const shape = design.shapeById[v.id];
    if (!passage || !isPassageTarget(shape)) {
      issues.set(v.key, "unsupported");
      continue;
    }
    const axis = direction(v.point);
    const before = rows[v.slot - 1] ?? (path.closed ? rows.at(-1) : undefined),
      after = rows[v.slot];
    if (
      (before && dot(step(before.at(-2)!, before.at(-1)!), axis) < 0.75) ||
      (after && dot(step(after[0], after[1]), axis) < 0.75)
    )
      issues.set(v.key, "direction");
    if (shape.kind === "flag") {
      if (
        Math.hypot(v.point.x - shape.x, v.point.y - shape.y) <
        shape.radius + margin
      )
        issues.set(v.key, "flag");
    } else if (shape.width <= 2 * margin) issues.set(v.key, "opening");
    else if (
      passage.mode === "opening" &&
      (shape.kind === "tower" || shape.kind === "ladder")
    ) {
      const slot = openings(shape)[passage.level],
        height = (v.point.z ?? 0) + tube;
      if (
        !slot ||
        height - slot.bottom < margin ||
        slot.bottom + slot.height - height < margin
      )
        issues.set(v.key, "opening");
    } else if (
      passage.mode === "through" &&
      (shape.kind === "gate" || shape.kind === "divegate") &&
      ((shape.height ?? shape.width) <= 2 * margin ||
        (shape.kind === "gate" &&
          ((v.point.z ?? 0) + tube < (shape.elevation ?? 0) + margin ||
            (v.point.z ?? 0) + tube >
              (shape.elevation ?? 0) + shape.height - margin)))
    )
      issues.set(v.key, "opening");
  }
  const check = createLegCheck(design);

  for (const [i, row] of rows.entries()) {
    if (expired()) return "budget" as const;
    const start = expected.get(i),
      end = expected.get((i + 1) % path.points.length);
    if (start) current = start.key;
    for (const [k, p] of row.entries()) {
      if (!Number.isFinite(p.x + p.y + p.z)) return "conflict" as const;
      minHeight = Math.min(minHeight, p.z + tube);
      if (p.z + tube < margin) issues.set(current, "ground");
      if (!k) continue;
      const d = step(row[k - 1], p);
      if (!d.length) continue;
      length += d.length;
      if (previous) compare(previous, d);
      first ??= d;
      previous = d;
    }
    const issue = check(row, start?.id, end?.id);
    if (issue && !issues.has(current)) issues.set(current, issue);
  }
  if (path.closed && first && previous) compare(previous, first);
  if (!length) return "conflict" as const;
  return { issues, length, maxTurn, maxSlopeChange, minHeight };
}

export function createLegCheck(design: TrackDesign) {
  // Reject shortcuts between samples as well as hits on a sample. Broad
  // phase per leg avoids comparing every edge with every obstacle.
  const obstacles = design.shapeOrder
    .map((id) => design.shapeById[id])
    .filter(isPassageTarget)
    .map((shape) => {
      const center = attachPassage({ x: shape.x, y: shape.y }, shape);
      const link = center.passage;
      const axis = link
        ? direction({ ...shape, passage: link })
        : { x: 0, y: 0, z: 0 };
      const width =
        shape.kind === "flag" ? shape.radius + 0.45 : shape.width / 2 + margin;
      const extent =
        width +
        (shape.kind === "divegate" ? (shape.height ?? shape.width) / 2 : 0);
      return { shape, axis, width, extent, center };
    });
  return (row: Sample[], start?: string, end?: string) => {
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const p of row) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
    for (const { shape, axis, width, extent, center } of obstacles) {
      if (
        shape.x < left - extent ||
        shape.x > right + extent ||
        shape.y < top - extent ||
        shape.y > bottom + extent
      )
        continue;
      for (let k = 1; k < row.length; k++) {
        const a = row[k - 1],
          b = row[k],
          dx = b.x - a.x,
          dy = b.y - a.y,
          dz = b.z - a.z;
        const x = a.x - shape.x,
          y = a.y - shape.y;
        if (shape.kind === "flag") {
          const t = Math.max(
            0,
            Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1))
          );
          if ((x + t * dx) ** 2 + (y + t * dy) ** 2 < width * width)
            return "flag" as const;
          continue;
        }
        const z = a.z - (shape.kind === "divegate" ? (center.z ?? 0) : 0);
        const speed = dx * axis.x + dy * axis.y + dz * axis.z;
        if (Math.abs(speed) < 1e-8) continue;
        const t = -(x * axis.x + y * axis.y + z * axis.z) / speed;
        if (t < 0 || t > 1) continue;
        if (
          (k === 1 && t < 1e-5 && shape.id === start) ||
          (k === row.length - 1 && t > 1 - 1e-5 && shape.id === end)
        )
          continue;
        const side = (shape.rotation * Math.PI) / 180;
        const u = (x + t * dx) * Math.cos(side) + (y + t * dy) * Math.sin(side);
        if (Math.abs(u) > width) continue;
        if (shape.kind === "divegate") {
          if (
            Math.hypot(x + t * dx, y + t * dy, z + t * dz) >
            Math.hypot(width, (shape.height ?? shape.width) / 2 + margin)
          )
            continue;
        } else {
          const h = a.z + dz * t + tube - (shape.elevation ?? 0);
          if (
            h < -margin ||
            h >
              shape.height *
                (shape.kind === "tower" ? (shape.levels ?? 1) : 1) +
                margin
          )
            continue;
        }
        return "crossing" as const;
      }
    }
    return null;
  };
}
