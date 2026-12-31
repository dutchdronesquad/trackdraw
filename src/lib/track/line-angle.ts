import type { PolylineShape, Shape } from "@/lib/types";
import { getPolyline2DDerived } from "./polyline-derived";
import { normalizeRotationDegrees } from "./orientation";

type Point = { x: number; y: number };

const MAX_DISTANCE_METRES = 1.6;

/** Markers stand beside the line, so they have no side to put square to it. */
export const standsAcrossLine = (kind: string) =>
  kind !== "flag" && kind !== "cone" && kind !== "label";

/** Rotation that puts an opening square to the nearest Race Line, if one passes here. */
export function squareToLineRotation(
  point: Point,
  shapes: Iterable<Shape>
): number | null {
  let best = MAX_DISTANCE_METRES;
  let angle: number | null = null;
  for (const shape of shapes) {
    if (shape.kind !== "polyline" || shape.points.length < 2) continue;
    for (const samples of getPolyline2DDerived(shape as PolylineShape)
      .smoothSegmentPoints) {
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1],
          b = samples[i];
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const squared = dx * dx + dy * dy;
        if (!squared) continue;
        const t = Math.max(
          0,
          Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / squared)
        );
        const distance = Math.hypot(
          point.x - a.x - t * dx,
          point.y - a.y - t * dy
        );
        if (distance >= best) continue;
        best = distance;
        angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      }
    }
  }
  return angle === null ? null : normalizeRotationDegrees(angle + 90);
}

/** Smallest turn between two headings. An opening can be flown from both sides. */
export function openingAngleDifference(a: number, b: number) {
  const half = (((a - b) % 180) + 180) % 180;
  return Math.min(half, 180 - half);
}
