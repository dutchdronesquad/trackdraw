import type { PolylinePoint as Point } from "@/lib/types";

export const MIN_TURN_RADIUS = 0.5;
const EPS = 1e-8;
export function isTurn(p: Point) {
  return (
    Number.isFinite(p.turnRadius) && (p.turnRadius ?? 0) >= MIN_TURN_RADIUS
  );
}
type Direction = { x: number; y: number };
function direction(a: Point, b: Point) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    length,
    x: (b.x - a.x) / (length || 1),
    y: (b.y - a.y) / (length || 1),
  };
}
function move(p: Point, dir: Direction, d: number): Point {
  return { x: p.x + d * dir.x, y: p.y + d * dir.y, z: p.z ?? 0 };
}
function normal(dir: Direction) {
  return { x: -dir.y, y: dir.x };
}

function corner(points: Point[], i: number, closed: boolean) {
  const v = points[i],
    n = points.length;
  if (!isTurn(v) || n < 3 || (!closed && (i === 0 || i === n - 1))) return null;
  const a = points[(i + n - 1) % n],
    b = points[(i + 1) % n];
  const incoming = direction(a, v),
    outgoing = direction(v, b);
  if (Math.min(incoming.length, outgoing.length) < EPS) return null;
  const cross = incoming.x * outgoing.y - incoming.y * outgoing.x;
  const dot = incoming.x * outgoing.x + incoming.y * outgoing.y;
  const angle = Math.atan2(cross, dot);
  if (Math.abs(angle) < EPS) return null;
  const requested = v.turnRadius!;
  // A hairpin has no finite intersection of the parallel legs. Use the
  // vertex as the apex and the direction bisector as the axis of symmetry.
  const hairpin = dot < -Math.SQRT1_2 && !isTurn(a) && !isTurn(b);
  const factor = hairpin ? 1 : Math.tan(Math.abs(angle) / 2);
  const available = Math.min(incoming.length, outgoing.length);
  const trim = Math.min(requested * factor, available);
  return { v, incoming, outgoing, angle, requested, hairpin, factor, trim };
}

function arc(c: NonNullable<ReturnType<typeof corner>>) {
  const { v, incoming, outgoing, angle, requested, hairpin, trim, factor } = c;
  const side = Math.sign(angle);
  const axis = direction(outgoing, incoming);
  const radius = hairpin
    ? Math.min(
        trim,
        Math.min(incoming.length, outgoing.length) *
          Math.sin(Math.abs(angle) / 2)
      )
    : trim / factor;
  const start = hairpin
    ? move(move(v, axis, -radius), normal(axis), -side * radius)
    : move(v, incoming, -trim);
  const center = hairpin
    ? move(v, axis, -radius)
    : move(start, normal(incoming), side * radius);
  const sweep = hairpin ? side * Math.PI : angle;
  const initial = Math.atan2(start.y - center.y, start.x - center.x);
  const halfSteps = Math.max(2, Math.ceil(Math.abs(sweep) * 12));
  const samples = Array.from({ length: halfSteps * 2 + 1 }, (_, i) => {
    const t = initial + (sweep * i) / (2 * halfSteps);
    return move(center, { x: Math.cos(t), y: Math.sin(t) }, radius);
  });
  samples[0] = start;
  if (!hairpin) samples[2 * halfSteps] = move(v, outgoing, trim);
  return {
    center,
    radius,
    clamped: radius + EPS < requested,
    entry: samples.slice(0, halfSteps + 1),
    exit: samples.slice(halfSteps),
    axis: hairpin ? axis : null,
  };
}

export function deriveTurns(points: Point[], closed = false) {
  const corners = points.map((_, i) => corner(points, i, closed));
  // Allocate a shared straight proportionally, without moving either vertex.
  for (let i = 0; i < points.length; i++) {
    const a = corners[i],
      b = corners[(i + 1) % points.length];
    if (!a || !b) continue;
    const scale = a.outgoing.length / (a.trim + b.trim);
    if (scale < 1) {
      a.trim *= scale;
      b.trim *= scale;
    }
  }
  return corners.map((c) => (c ? arc(c) : null));
}

type Turn = ReturnType<typeof arc>;
// Split each arc at its midpoint to retain one segment per original edge.
// The profile, insertion targets and warnings all use those original indices.
export function turnSegments(
  points: Point[],
  closed: boolean,
  ordinary: Point[][]
) {
  const turns = deriveTurns(points, closed);
  if (!turns.some(Boolean)) return ordinary;
  return ordinary.map((segment, i) => {
    const next = (i + 1) % points.length;
    const from = turns[i],
      to = turns[next];
    if (!from && !to) return segment;
    const a = from?.exit.at(-1) ?? points[i],
      b = to?.entry[0] ?? points[next];
    return [
      ...(from?.exit ?? [a]),
      ...straight(a, b, from, to),
      ...(to?.entry ?? [b]),
    ];
  });
}

function straight(a: Point, b: Point, from: Turn | null, to: Turn | null) {
  const axis = to?.axis ?? from?.axis;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const distance = axis ? dx * axis.x + dy * axis.y : 0;
  const steps = Math.max(2, Math.min(64, Math.ceil(Math.hypot(dx, dy) * 2)));
  return Array.from({ length: steps - 1 }, (_, i) => {
    const t = (i + 1) / steps,
      ease = t * t * (3 - 2 * t);
    // For a hairpin, ease any lateral offset so both legs meet the arc
    // tangentially even when the gates are not exactly a diameter apart.
    const lateral = axis ? t - ease : 0;
    return {
      x: a.x + dx * t - lateral * (dx - distance * (axis?.x ?? 0)),
      y: a.y + dy * t - lateral * (dy - distance * (axis?.y ?? 0)),
      z: (a.z ?? 0) + ease * ((b.z ?? 0) - (a.z ?? 0)),
    };
  });
}
