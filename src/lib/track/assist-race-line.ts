import type { PolylinePoint as Point, PolylineShape, Shape } from "../types";
import { fitDraft } from "./flow-fit";
import { smoothPolylinePointSegments } from "./geometry";
import {
  attachPassage,
  isPassageTarget,
  openings,
  resolvePassage,
  type Target,
} from "./passages";

type Visit = {
  obstacle: Target;
  at: number;
  point: Point;
  before: Point;
  after: Point;
  distance: number;
};
const gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

// Detect plane crossings on the fitted line. For horizontal openings and poles,
// keep only the closest projection during each continuous visit.
function detect(rows: Point[][], targets: Target[], closed: boolean) {
  const visits: Visit[] = [];
  // Broad phase once per sampled leg, not per obstacle or cursor event.
  const bounds = rows.map((row) => {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of row) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY };
  });
  for (const obstacle of targets) {
    const angle = (obstacle.rotation * Math.PI) / 180,
      u = Math.cos(angle),
      v = Math.sin(angle);
    const proximity = obstacle.kind === "flag" || obstacle.kind === "divegate";
    const radius =
      obstacle.kind === "flag"
        ? obstacle.radius + 0.7
        : obstacle.kind === "divegate"
          ? Math.min(obstacle.width, obstacle.height ?? obstacle.width) / 2
          : obstacle.width / 2 + 0.6;
    let nearest: Visit | undefined;
    const start = visits.length;
    for (let i = 0; i < rows.length; i++) {
      const b = bounds[i];
      if (
        obstacle.x < b.minX - radius ||
        obstacle.x > b.maxX + radius ||
        obstacle.y < b.minY - radius ||
        obstacle.y > b.maxY + radius
      ) {
        nearest = undefined;
        continue;
      }
      const row = rows[i];
      for (let k = 1; k < row.length; k++) {
        const before = row[k - 1],
          after = row[k],
          dx = after.x - before.x,
          dy = after.y - before.y,
          x = obstacle.x - before.x,
          y = obstacle.y - before.y;
        if (
          Math.abs(x) > radius + Math.abs(dx) ||
          Math.abs(y) > radius + Math.abs(dy)
        ) {
          nearest = undefined;
          continue;
        }
        const squared = dx * dx + dy * dy;
        if (squared < 1e-12) continue;
        let t: number;
        if (proximity)
          t = Math.max(0, Math.min(1, (dx * x + dy * y) / squared));
        else {
          const dot = dy * u - dx * v;
          if (dot * dot < squared * 0.16) continue;
          t = (y * u - x * v) / dot;
          if (t < 0 || t > 1) continue;
        }
        const distance = Math.hypot(t * dx - x, t * dy - y);
        if (distance > radius) {
          nearest = undefined;
          continue;
        }
        const at = i + (k - 1 + t) / (row.length - 1);
        const visit = {
          at,
          obstacle,
          before,
          after,
          point: {
            x: before.x + t * dx,
            y: before.y + t * dy,
            z: (before.z ?? 0) * (1 - t) + (after.z ?? 0) * t,
          },
          distance,
        };
        if (proximity && nearest) {
          if (distance < nearest.distance)
            visits[visits.length - 1] = nearest = visit;
        } else if (visits.length === start || at - visits.at(-1)!.at > 1e-5) {
          visits.push(visit);
          nearest = visit;
        }
      }
    }
    if (
      closed &&
      visits.length > start + 1 &&
      gap(rows[0][0], obstacle) <= radius
    ) {
      const first = visits[start],
        last = visits.at(-1)!;
      if (proximity || first.at + rows.length - last.at < 1e-5)
        visits.splice(
          first.distance <= last.distance ? visits.length - 1 : start,
          1
        );
    }
  }
  return visits.sort((a, b) => a.at - b.at || a.distance - b.distance);
}

// Only fill the new sketch. An existing line, explicit heights and freehand
// points remain authoritative. Interpolate by distance so a short spiral
// between two openings never falls back to ground level.
function fillHeights(points: Point[], closed: boolean, prefix: number) {
  const anchors: number[] = [],
    distances = [0];
  for (const [i, p] of points.entries()) {
    if (i) distances.push(distances[i - 1] + gap(points[i - 1], p));
    if (
      i < prefix ||
      p.freehand ||
      p.z ||
      p.passage?.mode === "opening" ||
      p.passage?.mode === "through" ||
      p.passage?.mode === "over"
    )
      anchors.push(i);
  }
  const n = points.length;
  if (!anchors.length) return;
  if (closed) {
    distances.push(distances[n - 1] + gap(points[n - 1], points[0]));
    anchors.push(anchors[0] + n);
  } else {
    if (anchors[0] !== 0) anchors.unshift(0);
    if (anchors[anchors.length - 1] < n - 1) anchors.push(n - 1);
  }
  const distance = (i: number) =>
    distances[i % n] + (i >= n ? distances[n] : 0);
  for (let k = 1; k < anchors.length; k++) {
    const a = anchors[k - 1],
      b = anchors[k],
      span = distance(b) - distance(a);
    if (span < 0.001) continue;
    const left = points[a % n].z ?? 0,
      right = points[b % n].z ?? 0;
    for (let j = a + 1; j < b; j++) {
      const i = j % n,
        t = (distance(j) - distance(a)) / span;
      const z = left + (right - left) * t;
      points[i] = { ...points[i], z };
    }
  }
}

export function assistRaceLine(
  points: Point[],
  closed: boolean,
  shapes: Shape[],
  source?: PolylineShape | null
) {
  const fitted = fitDraft(points, closed, source);
  if (points.length < 2) return fitted;
  if (points.every((p) => p.freehand)) return fitted;
  const targets = shapes
    .filter(isPassageTarget)
    .filter((o) => o.kind !== "flag" || o.meta?.notOnRoute !== true);
  if (!targets.length) return fitted;
  const rows = smoothPolylinePointSegments(fitted, {
    closed,
    samplesPerSegment: 18,
  });
  if (!rows.length) return fitted;
  const result = points.slice(),
    insertions = new Map<number, Point[]>();
  const prefix = source
    ? points.findIndex(
        (p, i) => p.x !== source.points[i]?.x || p.y !== source.points[i]?.y
      )
    : 0;
  if (prefix < 0) return fitted;
  const visits = detect(rows, targets, closed).filter(
    (v) =>
      v.at >= Math.max(0, prefix - 1) &&
      !points[Math.floor(v.at)]?.turnRadius &&
      !points[Math.ceil(v.at) % points.length]?.turnRadius
  );
  const stackCount = new Map<string, number>();
  for (const { obstacle: o } of visits)
    if (o.kind === "ladder" || o.kind === "tower")
      stackCount.set(o.id, (stackCount.get(o.id) ?? 0) + 1);
  const previous = new Map<
    string,
    { index: number; point: Point; at: number }
  >();
  let changed = false;
  for (const { obstacle: o, point, before, after, at } of visits) {
    const i = Math.min(Math.floor(at), rows.length - 1),
      j = (i + 1) % points.length;
    const near =
      gap(point, points[i]) <= 0.45
        ? i
        : gap(point, points[j]) <= 0.45
          ? j
          : null;
    if (
      near !== null &&
      (near < prefix || result[near].passage || result[near].freehand)
    )
      continue;
    if (points[j].freehand || points[i].freehand) continue;
    const last = previous.get(o.id);
    let p = attachPassage(point, o, before, after);
    const link = p.passage;
    if (!link) continue;
    if (
      (o.kind === "ladder" || o.kind === "tower") &&
      link.mode === "opening"
    ) {
      const n = openings(o).length;
      if (!n) continue;
      const level =
        (stackCount.get(o.id) ?? 0) > 1
          ? n - 1 - ((last?.index ?? 0) % n)
          : link.level;
      p = resolvePassage({ ...p, passage: { ...link, level } }, o);
    } else if (o.kind === "divegate" && link.mode === "through") {
      // A flat sketch carries no vertical direction. Start with a dive, then
      // alternate on a return visit.
      const slope = (after.z ?? 0) - (before.z ?? 0);
      const down =
        Math.abs(slope) > 0.001
          ? slope < 0
          : last
            ? !last.point.passage?.reverse
            : true;
      p = resolvePassage({ ...p, passage: { ...link, reverse: down } }, o);
    } else if (
      o.kind === "gate" &&
      link.mode === "through" &&
      last &&
      link.reverse !== last.point.passage?.reverse &&
      at - last.at <= 4 &&
      last.point.passage?.mode === "through"
    ) {
      p = resolvePassage(
        { ...p, passage: { ...link, mode: "over", clearance: 0.62 } },
        o
      );
    }
    if (near !== null) result[near] = p;
    else {
      const list = insertions.get(i) ?? [];
      if (list.length && gap(list.at(-1)!, p) < 0.15) continue;
      list.push(p);
      insertions.set(i, list);
    }
    changed = true;
    previous.set(o.id, { index: (last?.index ?? 0) + 1, point: p, at });
  }
  if (!changed) return fitted;
  const next = result.flatMap((p, i) => [p, ...(insertions.get(i) ?? [])]);
  fillHeights(next, closed, prefix);
  return fitDraft(next, closed, source);
}
