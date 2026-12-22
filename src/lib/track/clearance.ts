import { wallSegments } from "./alkmaar-shell";
import { Box3, Vector3, type CatmullRomCurve3 } from "three";
import type { PolylineShape, Shape } from "../types";
import { getPolylineCurve3Derived } from "./polyline-derived-3d";
import { POLYLINE_3D_HEIGHT_OFFSET as lift } from "./constants";
import { clearanceFrame } from "./clearance-frames";
import { direction } from "./route-quality";

export type Request = {
  line: PolylineShape;
  shapes: Shape[];
  ceiling?: number;
  hallCenter?: [number, number];
  diameter: number;
  margin: number;
};
type XYZ = [number, number, number];
export type Hit = {
  id?: string;
  surface: "floor" | "ceiling" | "wall" | "frame";
  gap: number;
  at: number;
  position: XYZ;
  points: XYZ[];
  level?: number;
  wrongWay?: boolean;
};
export type Review = {
  hits: Hit[];
  unsupported: Shape["kind"][];
  limited: boolean;
};
const tolerance = 0.005;
const budget = Symbol("budget");

// On one cubic span the deviation from linear interpolation is a cubic
// with zero endpoints. Recover the two interior Bézier controls from
// values at 1/3 and 2/3. Their convex hull bounds the entire deviation.
function chords(curve: CatmullRomCurve3) {
  const n = curve.points.length - (curve.closed ? 0 : 1);
  const result = [curve.getPoint(0)];
  function split(t: number, u: number, a: Vector3, b: Vector3, depth: number) {
    if (result.length >= 24000 || depth > 14) throw budget;
    const delta = (k: number) =>
      curve.getPoint(t + (u - t) * k).sub(a.clone().lerp(b, k));
    const p = delta(1 / 3),
      q = delta(2 / 3);
    if (
      p.clone().multiplyScalar(3).addScaledVector(q, -1.5).length() <=
        tolerance &&
      q.multiplyScalar(3).addScaledVector(p, -1.5).length() <= tolerance
    ) {
      result.push(b);
      return;
    }
    const mid = (t + u) / 2,
      m = curve.getPoint(mid);
    split(t, mid, a, m, depth + 1);
    split(mid, u, m, b, depth + 1);
  }
  for (let i = 0; i < n; i++)
    split(i / n, (i + 1) / n, result.at(-1)!, curve.getPoint((i + 1) / n), 0);
  return result;
}

// Squared distance to a convex box is convex along a segment. Bisect its
// derivative, keeping the remaining interval as a conservative error bound.
function closest(a: Vector3, b: Vector3, box: Box3) {
  const d = b.clone().sub(a),
    length = d.length();
  let lo = 0,
    hi = 1;
  const p = new Vector3(),
    nearest = new Vector3();
  for (let i = 0; i < 32 && (hi - lo) * length > 0.001; i++) {
    const t = (lo + hi) / 2;
    p.lerpVectors(a, b, t);
    box.clampPoint(p, nearest);
    if (p.equals(nearest)) return { t, distance: 0 };
    if (p.sub(nearest).dot(d) > 0) hi = t;
    else lo = t;
  }
  const t = (lo + hi) / 2;
  return {
    t,
    distance: Math.max(
      0,
      box.distanceToPoint(p.lerpVectors(a, b, t)) - ((hi - lo) * length) / 2
    ),
  };
}

export function reviewClearance({
  line,
  shapes,
  ceiling,
  hallCenter,
  diameter,
  margin,
}: Request): Review {
  const hits: Hit[] = [],
    unsupported = new Set<Shape["kind"]>();
  const partial = () => ({
    hits,
    unsupported: [...unsupported],
    limited: true,
  });
  if (
    line.points.length < 2 ||
    line.points.length > 512 ||
    shapes.length > 512 ||
    !(diameter > 0 && margin >= 0)
  )
    return partial();
  const curve = getPolylineCurve3Derived(line, { heightOffset: lift })?.curve;
  if (!curve) return partial();
  let work = 0;
  try {
    const path = chords(curve);
    const radius = diameter / 2,
      reach = radius + margin + tolerance;
    let distance = 0;
    const lengths = path.map((p, i) => {
      if (i) distance += p.distanceTo(path[i - 1]);
      return distance;
    });
    if (!Number.isFinite(distance) || distance === 0) return partial();
    // A configured location has a perimeter independent of the sports floor.
    // Its convex footprint is the intersection of inward-facing half-spaces.
    function wallGap(p: Vector3) {
      let gap = Infinity;
      for (const wall of wallSegments)
        gap = Math.min(
          gap,
          wall.clearance(p.x - hallCenter![0], p.z - hallCenter![1])
        );
      return gap;
    }
    function scan(surface: Hit["surface"], shape?: Shape) {
      if (
        shape?.kind === "ladder" &&
        (!Number.isInteger(shape.rungs) || shape.rungs < 1 || shape.rungs > 100)
      )
        throw budget;
      const frame = shape && clearanceFrame(shape);
      if (shape && !frame) {
        unsupported.add(shape.kind);
        return;
      }
      const segment = new Box3();
      let active: Hit | undefined;
      let a = frame?.local(path[0]) ?? path[0];
      for (let i = 1; i < path.length; i++) {
        if (++work > 1500000) throw budget;
        const b = frame?.local(path[i]) ?? path[i];
        let gap = Infinity,
          t = 0;
        if (frame) {
          segment.min.copy(a).min(b).addScalar(-reach);
          segment.max.copy(a).max(b).addScalar(reach);
          if (segment.intersectsBox(frame.bounds))
            for (const box of frame.parts) {
              if (++work > 1500000) throw budget;
              if (!segment.intersectsBox(box)) continue;
              work += 20;
              const test = closest(a, b, box);
              if (test.distance < gap) {
                gap = test.distance;
                t = test.t;
              }
            }
        } else {
          const height = (p: Vector3) =>
            surface === "floor"
              ? p.y
              : surface === "wall"
                ? wallGap(p)
                : ceiling! - p.y;
          t = height(b) < height(a) ? 1 : 0;
          gap = height(t ? b : a);
        }
        a = b;
        gap -= radius + tolerance;
        if (gap > margin) {
          active = undefined;
          continue;
        }
        if (!active || active.points.length > 300) {
          if (hits.length >= 200) throw budget;
          active = {
            id: shape?.id,
            surface,
            gap: Infinity,
            at: 0,
            position: [0, 0, 0],
            points: [path[i - 1].toArray()],
          };
          hits.push(active);
        }
        active.points.push(path[i].toArray());
        if (gap < active.gap) {
          active.gap = gap;
          active.at = lengths[i - 1] + t * (lengths[i] - lengths[i - 1]);
          active.position = path[i - 1].clone().lerp(path[i], t).toArray();
        }
      }
    }
    scan("floor");
    if (hallCenter) scan("wall");
    if (ceiling !== undefined) scan("ceiling");
    for (const shape of shapes)
      if (shape.kind !== "polyline" && shape.kind !== "label")
        scan("frame", shape);

    // Linked points survive as controls on the shared curve. Match them
    // monotonically so two passes through the same coordinates stay distinct.
    let cursor = 0;
    for (const p of line.points) {
      const link = p.passage;
      if (!link) continue;
      const target = new Vector3(p.x, Math.max(0, p.z ?? 0) + lift, p.y);
      let idx = cursor;
      while (idx < path.length && path[idx].distanceToSquared(target) >= 1e-10)
        idx++;
      if (idx === path.length) return partial();
      cursor = idx + 1;
      const shape = shapes.find((s) => s.id === link.obstacleId);
      if (shape?.kind !== "ladder" && shape?.kind !== "gate") continue;
      const axis = direction(p);
      const before = path[idx - 1] ?? (line.closed ? path.at(-2) : undefined),
        after = path[idx + 1] ?? (line.closed ? path[1] : undefined);
      const dot = (q: Vector3) =>
        (q.x - target.x) * axis.x + (q.z - target.z) * axis.y;
      const wrongWay = !!(
        (before && dot(before) >= 0) ||
        (after && dot(after) <= 0)
      );
      const level = link.mode === "opening" ? link.level + 1 : undefined;
      const hit = hits.find(
        (h) =>
          h.id === shape.id &&
          h.wrongWay === undefined &&
          Math.abs(h.at - lengths[idx]) < 1
      );
      if (hit) {
        hit.level = level;
        hit.wrongWay = wrongWay;
      } else if (wrongWay) {
        if (hits.length >= 200) throw budget;
        hits.push({
          surface: "frame",
          id: shape.id,
          at: lengths[idx],
          position: target.toArray(),
          gap: Infinity,
          wrongWay,
          level,
          points: path
            .slice(Math.max(0, idx - 1), idx + 2)
            .map((q) => q.toArray()),
        });
      }
    }
    hits.sort((a, b) => a.at - b.at);
    return { hits, unsupported: [...unsupported], limited: false };
  } catch (e) {
    if (e !== budget) throw e;
    return partial();
  }
}
