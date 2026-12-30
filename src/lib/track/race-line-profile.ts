import type { PolylineShape, Shape, TrackDesign } from "@/lib/types";
import { getPolyline2DDerived } from "./polyline-derived";
import {
  getObstacleNumberMap,
  getObstaclePathTolerance,
  projectPointOntoSegment,
} from "./obstacleNumbering";

type Sample = { x: number; y: number; z: number; d: number };
type Passage = {
  shape: Shape;
  number: number;
  d: number;
  z: number;
  distance: number;
};

// Keep the closest projection per visit. Leaving the obstacle's tolerance
// between samples ends a visit, even on a short out-and-back route.
function visits(
  samples: Sample[],
  shape: Shape,
  number: number,
  closed: boolean
) {
  const tolerance = getObstaclePathTolerance(shape);
  const result: Passage[] = [];
  let active = false;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i];
    const { distance, progress } = projectPointOntoSegment(shape, a, b);
    if (distance <= tolerance) {
      const hit = {
        shape,
        number,
        d: a.d + (b.d - a.d) * progress,
        z: a.z + (b.z - a.z) * progress,
        distance,
      };
      if (!active) result.push(hit);
      else if (distance < result[result.length - 1].distance)
        result[result.length - 1] = hit;
    }
    active = Math.hypot(shape.x - b.x, shape.y - b.y) <= tolerance;
  }
  const start = samples[0];
  if (
    closed &&
    active &&
    result.length > 1 &&
    Math.hypot(shape.x - start.x, shape.y - start.y) <= tolerance
  ) {
    const last = result.pop()!;
    if (last.distance < result[0].distance) result[0] = last;
  }
  return result;
}

export function getRaceLineProfile(design: TrackDesign, line: PolylineShape) {
  const closed = Boolean(line.closed);
  const samples: Sample[] = [];
  const handles: Sample[] = [];
  let length = 0;
  function add(point: PolylineShape["points"][number]) {
    const previous = samples.at(-1);
    const { x, y, z = 0 } = point;
    if (previous)
      length += Math.hypot(x - previous.x, y - previous.y, z - previous.z);
    const sample = { x, y, z, d: length };
    samples.push(sample);
    return sample;
  }
  const segments = getPolyline2DDerived(line).smoothSegmentPoints;
  if (line.points.length) handles.push(add(segments[0]?.[0] ?? line.points[0]));
  for (const segment of segments) {
    for (const point of segment.slice(1)) add(point);
    if (handles.length < line.points.length) handles.push(samples.at(-1)!);
  }
  // Number relative to the selected line, including secondary routes.
  const numbers = getObstacleNumberMap(
    {
      ...design,
      shapeOrder: [
        line.id,
        ...design.shapeOrder.filter((id) => id !== line.id),
      ],
    },
    line
  );
  const passages = Array.from(numbers, ([id, number]) =>
    visits(samples, design.shapeById[id], number, closed)
  )
    .flat()
    .sort((a, b) => a.d - b.d);
  const heights = handles.map((p) => p.z);
  return {
    length,
    closed,
    count: handles.length,
    handles,
    samples,
    passages,
    min: heights.length ? Math.min(...heights) : 0,
    max: heights.length ? Math.max(...heights) : 0,
  };
}
export type RaceLineProfile = ReturnType<typeof getRaceLineProfile>;

// Match by distance along the route, since several passes can share XY.
export function routeVisits(profile: RaceLineProfile) {
  const totals = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const { shape } of profile.passages)
    totals.set(shape.id, (totals.get(shape.id) ?? 0) + 1);
  return profile.passages.map((p) => {
    const current = (seen.get(p.shape.id) ?? 0) + 1;
    seen.set(p.shape.id, current);
    const index = profile.handles.findIndex(
      (h) =>
        Math.abs(h.d - p.d) < 1e-5 ||
        (profile.closed &&
          Math.abs(profile.length - Math.abs(h.d - p.d)) < 1e-5)
    );
    return { ...p, current, total: totals.get(p.shape.id)!, index };
  });
}
