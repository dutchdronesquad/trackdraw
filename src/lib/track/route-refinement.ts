import type {
  PolylinePoint as Point,
  PolylineShape,
  TrackDesign,
} from "../types";
import { getGeneratedRouteProfile } from "./items/registry";
import { attachPassage, isPassageTarget, resolvePassage } from "./passages";
import { encodeFlow, FLOW_STEPS, flowSample, hasFlow } from "./flow-segment";
import { distance2D, getPolylineSegment3DPoints } from "./geometry";
import { generateRaceLineDraft } from "./generated-route";
import {
  direction,
  assessLeg,
  reviewCurve,
  createLegCheck,
} from "./route-quality";

export type Visit = { key: string; id: string; point: Point; slot: number };
function reverse(p: Point, design: TrackDesign) {
  const link = p.passage;
  if (!link) return p;
  const passage =
    link.mode === "left" || link.mode === "right"
      ? {
          ...link,
          mode: link.mode === "left" ? ("right" as const) : ("left" as const),
        }
      : { ...link, reverse: !link.reverse };
  return resolvePassage({ ...p, passage }, design.shapeById[link.obstacleId]);
}

// A visit key addresses one occurrence, never all passes through a ladder.
function plan(line?: PolylineShape) {
  const visits: Visit[] = [];
  line?.points.forEach((point, slot) => {
    const link = point.passage;
    if (link)
      visits.push({ key: String(slot), id: link.obstacleId, point, slot });
  });
  return visits;
}

function fresh(
  design: TrackDesign,
  ids: string[],
  flipped: Set<string>,
  closed: boolean
) {
  const shapes = ids.map((id) => design.shapeById[id]);
  const anchors = shapes.map(
    (shape) =>
      getGeneratedRouteProfile(shape)?.getAnchor?.(shape) ?? {
        x: shape.x,
        y: shape.y,
        z: 1,
      }
  );
  return shapes.map((shape, i) => {
    const anchor = anchors[i];
    const before = anchors[i - 1] ?? (closed ? anchors.at(-1) : undefined);
    const after = anchors[i + 1] ?? (closed ? anchors[0] : undefined);
    let point = anchor;
    if (isPassageTarget(shape)) {
      if (shape.kind === "flag") {
        const heading =
          ((getGeneratedRouteProfile(shape)?.getHeadingDeg?.(shape) ??
            shape.rotation) *
            Math.PI) /
          180;
        // A flag is not an altitude constraint. Carry the adjacent flight height.
        point = {
          x: shape.x + Math.cos(heading),
          y: shape.y + Math.sin(heading),
          z: Math.max(0.5, ((before?.z ?? 0) + (after?.z ?? 0)) / 2),
        };
      }
      point = attachPassage(point, shape, before, after);
      const p = point.passage;
      if (p && shape.kind === "flag" && before && after) {
        // A long exit must not pull the tangent backwards on a hairpin.
        // Bisect the two unit travel vectors, keeping the reviewed side.
        const incoming = Math.atan2(shape.y - before.y, shape.x - before.x);
        const outgoing = Math.atan2(after.y - shape.y, after.x - shape.x);
        const angle = Math.atan2(
          Math.sin(outgoing - incoming),
          Math.cos(outgoing - incoming)
        );
        point = resolvePassage(
          { ...point, passage: { ...p, heading: incoming + angle / 2 } },
          shape
        );
      }
      if (p && shape.kind === "divegate" && Math.abs(Math.sin(p.pitch)) > 0.7) {
        point = { ...point, passage: { ...p, reverse: Math.sin(p.pitch) > 0 } };
      }
      if (flipped.has(shape.id)) point = reverse(point, design);
    }
    return { key: shape.id, id: shape.id, slot: i, point };
  });
}

function tangent(points: Point[], i: number, closed: boolean) {
  const p = points[i],
    n = points.length;
  if (p.passage) return direction(p);
  const a = points[i - 1] ?? (closed ? points[n - 1] : p),
    b = points[i + 1] ?? (closed ? points[0] : p);
  if (hasFlow(p) && p !== b) {
    const sample = flowSample(p, b, 1 / FLOW_STEPS);
    const d = distance2D(p, sample) || 1;
    return { x: (sample.x - p.x) / d, y: (sample.y - p.y) / d };
  }
  const d = distance2D(a, b) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
}

// Cubic Hermite in the editor's chord frame. Each leg has its own handle
// length, so changing one pass does not refit the rest of the lap.
function candidate(points: Point[], closed: boolean, factor: number) {
  const axes = points.map((_, i) => tangent(points, i, closed));
  return points.map((a, i) => {
    const j = (i + 1) % points.length,
      b = points[j];
    if (
      (!closed && !j) ||
      a.turnRadius ||
      b.turnRadius ||
      a.freehand ||
      b.freehand
    )
      return a;
    const d = Math.min(distance2D(a, b) * factor, 10);
    const row = Array.from({ length: FLOW_STEPS + 1 }, (_, k) => {
      const t = k / FLOW_STEPS,
        u = 1 - t,
        w = t * t * (3 - 2 * t);
      return {
        x: a.x + (b.x - a.x) * w + d * t * u * (u * axes[i].x - t * axes[j].x),
        y: a.y + (b.y - a.y) * w + d * t * u * (u * axes[i].y - t * axes[j].y),
      };
    });
    // JSON normalizes -0, so keep exact round trips stable.
    const flow = encodeFlow(a, b, row)?.map((n) => (n === 0 ? 0 : n));
    return { ...a, flow };
  });
}

function extension(point: Point, sign: number) {
  const axis = direction(point);
  return {
    x: point.x + 2 * sign * axis.x,
    y: point.y + 2 * sign * axis.y,
    z: Math.max(0, (point.z ?? 0) + sign * axis.z * 1.5),
  };
}

export function refineGeneratedRoute(
  design: TrackDesign,
  target?: PolylineShape,
  order?: string[],
  flipped = new Set<string>(),
  now = () => performance.now()
) {
  // Four profiles at up to 36 samples per leg. Check the deadline
  // between profiles and again on each leg of the final safety review.
  const start = now();
  if (design.shapeOrder.length > 1024 || (target?.points.length ?? 0) > 192)
    return "budget";
  const seed = generateRaceLineDraft(design);
  const { report } = seed;
  const original = plan(target);
  if (order) {
    const allowed = new Set(
      original.length ? original.map((v) => v.key) : report.supportedObstacleIds
    );
    if (
      order.length !== allowed.size ||
      order.some((key) => !allowed.delete(key))
    )
      return "conflict";
  }
  const closed = !!target?.closed && target.points.length >= 3;
  let visits: Visit[], points: Point[];
  if (original.length && target) {
    const byKey = new Map(original.map((v) => [v.key, v]));
    visits = (order ?? original.map((v) => v.key)).map((key) =>
      byKey.get(key)!
    );
    if (visits.some((v) => !isPassageTarget(design.shapeById[v.id])))
      return "conflict";

    points = target.points.slice();
    visits = visits.map((v, i) => {
      const slot = original[i].slot,
        point = flipped.has(v.key)
          ? reverse(v.point, design)
          : resolvePassage(v.point, design.shapeById[v.id]);
      points[slot] = point;
      return { ...v, point, slot };
    });
    if (visits.some((v) => !v.point.passage)) return "conflict";
    // A pull belongs to its original chord. Never transfer it across a reorder.
    points = points.map((p, i) => {
      const j = (i + 1) % points.length;
      return p === target.points[i] && points[j] === target.points[j]
        ? p
        : { ...p, flow: undefined };
    });
  } else {
    const ids = order ?? report.supportedObstacleIds;

    if (!ids.length) return "noObstacles";
    if (ids.length > 160) return "budget";
    visits = fresh(design, ids, flipped, closed);
    points = visits.map((v) => v.point);
    if (
      !closed &&
      points[0].passage &&
      points[0].passage.mode !== "left" &&
      points[0].passage.mode !== "right"
    ) {
      points.unshift(extension(points[0], -1));
      for (const v of visits) v.slot++;
    }
    const end = points.at(-1)!;
    if (
      !closed &&
      end.passage &&
      end.passage.mode !== "left" &&
      end.passage.mode !== "right"
    )
      points.push(extension(end, 1));
  }
  // Reserve room on both sides of a vertical opening. Without a high
  // approach and low exit the interpolator climbs back through the frame.
  const guides = new Map<number, Point>();
  for (const visit of visits) {
    const p = visit.point,
      link = p.passage;
    if (link?.mode !== "through" || Math.abs(Math.sin(link.pitch)) < 0.7)
      continue;
    const axis = direction(p);
    for (const side of [-1, 1]) {
      const i = visit.slot + side;
      const neighbor =
        points[i] ??
        (closed ? points[(i + points.length) % points.length] : undefined);
      if (!neighbor) continue;
      const dz = side * axis.z;
      if (
        ((neighbor.z ?? 0) - (p.z ?? 0)) * dz > 1 &&
        distance2D(p, neighbor) < 4
      )
        continue;
      const d = distance2D(p, neighbor);
      if (d < 2) continue;
      // Keep most of the inbound chord for the climb. Crest closer to the
      // opening without moving the preceding waypoint or changing the exit.
      const divingIn = side < 0 && dz > 0;
      const amount = divingIn
        ? Math.min(1.6 / d, 0.38)
        : Math.min(2.4 / d, 0.65);
      const slot = visit.slot + (side === 1 ? 1 : 0);
      if (guides.has(slot)) return "conflict";
      guides.set(slot, {
        x: p.x + (neighbor.x - p.x) * amount,
        y: p.y + (neighbor.y - p.y) * amount,
        z: Math.max(0.15, (p.z ?? 0) + dz * (divingIn ? 1.7 : 1.8)),
      });
    }
  }
  if (guides.size) {
    const slots: number[] = [];
    const expanded: Point[] = [];
    for (const [i, p] of points.entries()) {
      const guide = guides.get(i);
      if (guide) expanded.push(guide);
      slots.push(expanded.length);
      expanded.push(
        guides.has(i + 1) ||
          (closed && i === points.length - 1 && guides.has(0))
          ? { ...p, flow: undefined }
          : p
      );
    }
    const last = guides.get(points.length);
    if (last) expanded.push(last);
    points = expanded;
    visits = visits.map((v) => ({ ...v, slot: slots[v.slot] }));
  }
  if (points.length > 192) return "budget";
  if (points.length < 2 || (closed && points.length < 3)) return "conflict";
  if (
    points.some(
      (p, i) =>
        (i || closed) &&
        distance2D(p, points[(i + points.length - 1) % points.length]) < 0.05
    )
  )
    return "conflict";
  const used = new Set(visits.map((v) => v.id));
  const unlinked = original.length
    ? report.supportedObstacleIds.filter((id) => !used.has(id))
    : [];
  report.supportedObstacleIds = visits.map((v) => v.id);
  report.warnings = report.warnings.filter(
    (w) => w.type === "unsupported-shape"
  );
  for (const [i, v] of visits.entries()) {
    if (!i && !closed) continue;
    const prev = visits[i - 1] ?? visits.at(-1)!;
    if (v.id !== prev.id && distance2D(prev.point, v.point) < 2)
      report.warnings.push({
        type: "close-obstacles",
        shapeIds: [prev.id, v.id],
      });
  }
  const options = { closed, samplesPerSegment: 18 };
  const best = points.slice();
  const check = createLegCheck(design);
  const scores: number[] = [];
  // Keep the candidate count independent of machine speed. A 150-gate
  // course approached 50 ms with all profiles on throttled Chrome.
  const strengths = visits.length > 96 ? [0, 1.65] : [0, 0.85, 1.65, 2.6];
  for (const strength of strengths) {
    if (now() - start > 80) return "budget";
    const variant = strength ? candidate(points, closed, strength) : points;
    const rows = getPolylineSegment3DPoints(variant, options);
    for (const [i, row] of rows.entries()) {
      if (i % 16 === 0 && now() - start > 90) return "budget";
      const a = points[i],
        b = points[(i + 1) % points.length];
      const score =
        assessLeg(row, a, b) +
        (check(row, a.passage?.obstacleId, b.passage?.obstacleId) ? 1000 : 0);
      if (!strength || score < scores[i]) {
        scores[i] = score;
        best[i] = variant[i];
      }
    }
  }
  const path: PolylineShape = {
    kind: "polyline",
    id: target?.id ?? "suggestion",
    x: 0,
    y: 0,
    rotation: 0,
    points: best,
    closed,
    smooth: true,
    showArrows: true,
    meta: { generatedRoute: true, refinedRoute: true },
  };
  const quality = reviewCurve(design, path, visits, () => now() - start > 100);
  if (typeof quality === "string") return quality;
  if (
    quality.minHeight < 0.1 ||
    Array.from(quality.issues.values()).includes("opening")
  )
    return "conflict";
  return { path, report, visits, quality, unlinked, linked: !!original.length };
}
