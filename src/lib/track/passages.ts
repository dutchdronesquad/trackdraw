import type {
  PolylinePoint as Point,
  PolylineShape,
  RoutePassage,
  Shape,
  TrackDesign,
} from "../types";
import { getOpeningElevations } from "./items/registry";
import { POLYLINE_3D_HEIGHT_OFFSET as tube } from "./constants";
import { getTowerVisualSpec, getDiveGateVisualSpec } from "./elements/visual";
import { getMultiGpDiveGateArchLayout } from "./render3d-layout";

export type Target = Extract<
  Shape,
  { kind: "flag" | "gate" | "ladder" | "tower" | "divegate" }
>;
type Stack = Extract<Target, { kind: "ladder" | "tower" }>;
export function isPassageTarget(o?: Shape): o is Target {
  return (
    o?.kind === "gate" ||
    o?.kind === "flag" ||
    o?.kind === "ladder" ||
    o?.kind === "tower" ||
    o?.kind === "divegate"
  );
}

const rad = Math.PI / 180;
function divePitch(o: Extract<Target, { kind: "divegate" }>) {
  const variant = getDiveGateVisualSpec(o)?.variant;
  if (variant === "arch") return -getMultiGpDiveGateArchLayout(o).tiltRad;
  if (variant === "launch") return Math.PI / 2;
  return Math.PI / 2 - (o.tilt ?? 0) * rad;
}

export function passageTarget(raw: Point, shapes: Iterable<Shape>) {
  let best: Target | undefined,
    distance = Infinity;
  for (const o of shapes) {
    if (
      !isPassageTarget(o) ||
      (o.kind === "flag" && o.meta?.notOnRoute === true)
    )
      continue;
    const x = raw.x - o.x,
      y = raw.y - o.y,
      d = x * x + y * y;
    if (d >= distance) continue;
    const a = o.rotation * rad,
      c = Math.cos(a),
      s = Math.sin(a);
    const depth =
      o.kind === "divegate"
        ? (Math.abs(Math.sin(divePitch(o))) * (o.height ?? o.width)) / 2
        : 0;
    const gap =
      o.kind === "flag"
        ? Math.sqrt(d) - o.radius
        : Math.hypot(
            Math.max(0, Math.abs(x * c + y * s) - o.width / 2),
            Math.max(0, Math.abs(y * c - x * s) - depth)
          );
    if (gap <= 0.6) {
      distance = d;
      best = o;
    }
  }
  return best;
}

export function openings(o: Stack) {
  const count = o.kind === "ladder" ? o.rungs : (o.levels ?? 1);
  if (!Number.isInteger(count) || count < 1 || count > 100) return [];
  const height = o.kind === "ladder" ? o.height / count : o.height;
  const visual = o.kind === "tower" ? getTowerVisualSpec(o) : null;
  const panel =
    visual?.variant === "panel-frame" ? visual.panels.top.heightMeters : 0;
  const centers =
    o.kind === "ladder"
      ? getOpeningElevations(o)
      : Array.from(
          { length: count },
          (_, i) =>
            (o.elevation ?? 0) +
            height * (i + 0.5) +
            panel * (count === 1 ? 1 : i) -
            tube
        );
  return centers.map((center) => ({
    bottom: Math.max(0, center + tube - height / 2),
    height,
  }));
}
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
export function detachPassage(p: Point) {
  const next = { ...p };
  delete next.passage;
  return next;
}

export function resolvePassage(p: Point, o?: Shape): Point {
  const link = p.passage;
  if (!link) return p;
  if (
    !isPassageTarget(o) ||
    o.id !== link.obstacleId ||
    typeof link.reverse !== "boolean"
  )
    return detachPassage(p);
  let x = o.x,
    y = o.y,
    z = p.z ?? 0,
    heading = o.rotation * rad + Math.PI / 2,
    pitch = 0;
  const passage = { ...link };
  if (
    o.kind === "flag" &&
    (passage.mode === "left" || passage.mode === "right") &&
    Number.isFinite(passage.radius) &&
    Number.isFinite(passage.heading)
  ) {
    heading = passage.heading;
    passage.radius = clamp(passage.radius, o.radius + 0.1, 100);
    const offset = passage.radius * (passage.mode === "left" ? -1 : 1);
    x -= Math.sin(heading) * offset;
    y += Math.cos(heading) * offset;
  } else if (
    (o.kind === "ladder" || o.kind === "tower") &&
    passage.mode === "opening" &&
    Number.isInteger(passage.level) &&
    Number.isFinite(passage.aboveSill)
  ) {
    const slot = openings(o)[passage.level];
    if (!slot) return detachPassage(p);
    passage.aboveSill = clamp(
      passage.aboveSill,
      Math.max(0.1, tube - slot.bottom),
      slot.height - 0.1
    );
    z = Math.max(0, slot.bottom + passage.aboveSill - tube);
  } else if (
    (o.kind === "gate" || o.kind === "divegate") &&
    (passage.mode === "through" || passage.mode === "over") &&
    Number.isFinite(passage.clearance)
  ) {
    passage.clearance = clamp(passage.clearance, 0.1, 100);
    z = getOpeningElevations(o)[0];
    if (o.kind === "divegate") pitch = divePitch(o);
    if (passage.mode === "over") {
      z =
        (o.kind === "gate"
          ? (o.elevation ?? 0) + o.height - tube
          : z + (Math.abs(Math.cos(pitch)) * (o.height ?? o.width)) / 2) +
        passage.clearance;
      pitch = 0;
    }
  } else return detachPassage(p);
  passage.heading = heading;
  passage.pitch = pitch;
  if (
    p.x === x &&
    p.y === y &&
    p.z === z &&
    p.turnRadius === undefined &&
    p.flowGrip === undefined &&
    Object.entries(passage).every(
      ([key, value]) => value === link[key as keyof RoutePassage]
    )
  )
    return p;
  const next = { ...p, x, y, z, passage };
  delete next.turnRadius;
  delete next.flowGrip;
  return next;
}

export function attachPassage(
  p: Point,
  o: Target,
  previous?: Point,
  next?: Point
) {
  const a = previous ?? o,
    b = next ?? o;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = (next?.z ?? p.z ?? 0) - (previous?.z ?? p.z ?? 0);
  const heading = Math.atan2(dy, dx);
  const axis = o.rotation * rad + Math.PI / 2;
  const pitch = o.kind === "divegate" ? divePitch(o) : 0;
  const reverse =
    (dx * Math.cos(axis) + dy * Math.sin(axis)) * Math.cos(pitch) +
      dz * Math.sin(pitch) <
    -1e-8;
  const base = { obstacleId: o.id, heading, pitch, reverse };
  let passage: RoutePassage;
  if (o.kind === "flag") {
    const side =
      (p.y - o.y) * Math.cos(heading) - (p.x - o.x) * Math.sin(heading);
    passage = {
      ...base,
      reverse: false,
      mode: side < 0 ? "left" : "right",
      radius: 1,
    };
  } else if (o.kind === "ladder" || o.kind === "tower") {
    const slots = openings(o);
    const gap = (i: number) =>
      Math.abs(slots[i].bottom + slots[i].height / 2 - ((p.z ?? 0) + tube));
    const level = slots.reduce(
      (best, _, i) => (gap(i) < gap(best) ? i : best),
      0
    );
    passage = { ...base, mode: "opening", level, aboveSill: 0.3 };
  } else passage = { ...base, mode: "through", clearance: 1 };
  return resolvePassage({ ...p, passage }, o);
}

// Copy only the affected line. Committed points can be frozen or shared
// with undo history. Preview patches never mutate them.
export function resolveLine(
  line: PolylineShape,
  get: (id: string) => Shape | undefined,
  changed?: Set<string>
) {
  let points: Point[] | undefined;
  for (const [i, p] of line.points.entries()) {
    const link = p.passage;
    if (!link || (changed && !changed.has(link.obstacleId))) continue;
    const next = resolvePassage(p, get(link.obstacleId));
    if (next === p) continue;
    points ??= line.points.slice();
    points[i] = next;
  }
  return points ? { ...line, points } : line;
}

export function syncPassages(design: TrackDesign, ids: string[]) {
  const changed = new Set(ids);
  const affected: string[] = [];
  for (const id of design.shapeOrder) {
    const line = design.shapeById[id];
    if (line.kind !== "polyline") continue;
    const next = resolveLine(
      line,
      (key) => design.shapeById[key],
      changed.has(id) ? undefined : changed
    );
    if (next !== line) {
      line.points = next.points;
      affected.push(id);
    }
  }
  return affected;
}

export function previewPassages(
  line: PolylineShape,
  shapes: TrackDesign["shapeById"],
  patches: Record<string, Partial<Shape>>,
  rotation?: { shapeId: string; previewRotation: number } | null
) {
  const changed = Object.keys(patches);
  if (rotation) changed.push(rotation.shapeId);
  if (
    !changed.length ||
    !line.points.some(
      (p) => p.passage && changed.includes(p.passage.obstacleId)
    )
  )
    return line;
  return resolveLine(
    line,
    (id) => {
      const o = shapes[id],
        patch = patches[id];
      if (rotation?.shapeId === id)
        return { ...o, rotation: rotation.previewRotation };
      return patch ? ({ ...o, ...patch, kind: o.kind } as Shape) : o;
    },
    new Set(changed)
  );
}

export type Visit = { key: string; id: string; point: Point; slot: number };
// A visit key addresses one occurrence, never all passes through a ladder.
export function passageVisits(line?: PolylineShape) {
  const visits: Visit[] = [];
  line?.points.forEach((point, slot) => {
    const link = point.passage;
    if (link)
      visits.push({ key: String(slot), id: link.obstacleId, point, slot });
  });
  return visits;
}
