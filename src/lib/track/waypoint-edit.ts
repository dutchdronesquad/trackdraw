import type { PolylinePoint, PolylineShape } from "@/lib/types";
import { getPolyline2DDerived } from "./polyline-derived";
import { deriveTurns, isTurn, MIN_TURN_RADIUS } from "./turns";
import { feetToMeters, type MeasurementUnitSystem } from "./units";

export type WaypointField = "turnRadius" | "z";
const MAX_METRES = 100;

export function waypointValue(field: WaypointField, metres: number) {
  if (field === "turnRadius" && metres < MIN_TURN_RADIUS) return undefined;
  return Math.round(Math.max(0, Math.min(MAX_METRES, metres)) * 10) / 10;
}

// null cancels an invalid edit, undefined explicitly clears the radius.
export function parseWaypointValue(
  field: WaypointField,
  input: string,
  units: MeasurementUnitSystem
) {
  const value = input.trim().toLowerCase().replace(",", ".");
  if (field === "turnRadius" && (!value || value === "auto")) return undefined;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null;
  const n = Number(value);
  return waypointValue(field, units === "metric" ? n : feetToMeters(n));
}

function distance(a: PolylinePoint, b: PolylinePoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Circumradius of the rendered samples on either side of the vertex.
// For a retraced leg (exact reversal) the samples coincide.
function autoRadius(path: PolylineShape, idx: number) {
  const legs = getPolyline2DDerived(path).smoothSegmentPoints;
  const v = path.points[idx],
    a = legs[(idx + legs.length - 1) % legs.length].at(-2)!,
    b = legs[idx][1];
  const area2 = Math.abs((a.x - v.x) * (b.y - v.y) - (a.y - v.y) * (b.x - v.x));
  if (area2 < 1e-10) return MIN_TURN_RADIUS;
  const r = (distance(a, v) * distance(b, v) * distance(a, b)) / (2 * area2);
  return Math.max(MIN_TURN_RADIUS, Math.min(MAX_METRES, r));
}

export function waypointGrip(path: PolylineShape, idx: number) {
  const { points, closed } = path,
    n = points.length;
  const v = points[idx];
  if (!v || n < 3 || (!closed && (idx === 0 || idx === n - 1))) return null;
  const a = points[(idx + n - 1) % n],
    b = points[(idx + 1) % n];
  const left = distance(a, v),
    right = distance(b, v);
  if (Math.min(left, right) < 1e-6) return null;
  const x = (a.x - v.x) / left + (b.x - v.x) / right,
    y = (a.y - v.y) / left + (b.y - v.y) / right;
  const length = Math.hypot(x, y);
  if (length < 0.01) return null;
  const turn = isTurn(v) ? deriveTurns(points, closed)[idx] : null;
  const radius = turn?.radius ?? autoRadius(path, idx);
  // A semicircle's vertex is its apex. For other bends the centre
  // is r / sin(half the interior angle) away from the waypoint.
  const hairpin =
    length > 2 * Math.cos(Math.PI / 8) && !isTurn(a) && !isTurn(b);
  const ratio = hairpin
    ? 2
    : 1 + 1 / Math.sqrt(Math.max(1e-8, 1 - (length / 2) ** 2));
  return { x: x / length, y: y / length, radius, turn, ratio };
}

// A mobile curve handle is an HTML button above the canvas. Leave room for
// the other waypoint centres, even when the line doubles back on itself.
export function mobileGripAngle(
  path: PolylineShape,
  index: number,
  pixelsPerMeter: number,
  anchor: { x: number; y: number; width: number; height: number },
  bottomInset: number,
  preferred: number,
  reach: number
) {
  const centre = path.points[index];
  let best = preferred,
    clearance = -Infinity;
  for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8]) {
    const angle = preferred + (step * Math.PI) / 8;
    const dx = Math.cos(angle) * reach,
      dy = Math.sin(angle) * reach;
    const x = anchor.x + dx,
      y = anchor.y + dy;
    if (
      x < 22 ||
      x > anchor.width - 22 ||
      y < 22 ||
      y > anchor.height - bottomInset - 22
    )
      continue;
    let gap = Infinity;
    for (const point of path.points) {
      if (point === centre) continue;
      gap = Math.min(
        gap,
        Math.hypot(
          (point.x - centre.x) * pixelsPerMeter - dx,
          (point.y - centre.y) * pixelsPerMeter - dy
        )
      );
    }
    if (gap >= 34) return angle;
    if (gap > clearance) {
      best = angle;
      clearance = gap;
    }
  }
  return best;
}
