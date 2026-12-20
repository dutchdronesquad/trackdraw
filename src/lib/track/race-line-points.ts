import type { PolylinePoint, PolylineShape, Shape } from "@/lib/types";
import { getPolyline2DDerived } from "./polyline-derived";
import { getPolylineSegment3DPoints } from "./geometry";
import { getObstaclePathTolerance } from "./obstacleNumbering";
import { getOpeningElevations } from "./items/registry";

export type Insertion = { segmentIndex: number; point: PolylinePoint };

// Use the same sampled curve as the renderer, including the closing leg.
// A 3D hit has a height, so vertically stacked sections stay distinguishable.
export function nearestRaceLinePoint(
  path: PolylineShape,
  pointer: PolylinePoint,
  onlySegment?: number
) {
  const spatial = pointer.z !== undefined;
  const segments = spatial
    ? getPolylineSegment3DPoints(path.points, {
        closed: path.closed,
        samplesPerSegment: 18,
      })
    : getPolyline2DDerived(path).smoothSegmentPoints;
  let best: Insertion | null = null,
    minimum = Infinity;
  for (const [segmentIndex, samples] of segments.entries()) {
    if (onlySegment !== undefined && segmentIndex !== onlySegment) continue;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dz = (b.z ?? 0) - (a.z ?? 0);
      const x = pointer.x - a.x,
        y = pointer.y - a.y,
        z = spatial ? (pointer.z ?? 0) - (a.z ?? 0) : 0;
      const squared = dx * dx + dy * dy + (spatial ? dz * dz : 0);
      if (!squared) continue;
      const t = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / squared));
      const distance =
        (x - t * dx) ** 2 +
        (y - t * dy) ** 2 +
        (spatial ? (z - t * dz) ** 2 : 0);
      if (distance >= minimum) continue;
      minimum = distance;
      best = {
        segmentIndex,
        point: {
          x: a.x + t * dx,
          y: a.y + t * dy,
          z: Math.max(0, (a.z ?? 0) + t * dz),
        },
      };
    }
  }
  return best;
}

export function snapOpeningHeight(
  point: PolylinePoint,
  obstacles: Iterable<Shape>
) {
  let best: { shape: Shape; z: number } | null = null;
  let difference = 0.3 + 1e-9;
  for (const shape of obstacles) {
    if (
      shape.kind !== "gate" &&
      shape.kind !== "ladder" &&
      shape.kind !== "divegate"
    )
      continue;
    if (
      Math.hypot(shape.x - point.x, shape.y - point.y) >
      getObstaclePathTolerance(shape)
    )
      continue;
    for (const z of getOpeningElevations(shape)) {
      const delta = Math.abs(z - (point.z ?? 0));
      if (delta < difference) {
        difference = delta;
        best = { shape, z };
      }
    }
  }
  return best;
}
