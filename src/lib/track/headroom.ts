import type { PolylineShape } from "@/lib/types";
import { getSplinePeak } from "./geometry";
import { getPolyline2DDerived } from "./polyline-derived";
import { isTurn } from "./turns";
import { hasFlow } from "./flow-segment";
import { hasPassage } from "./passage-curve";

export const CEILING_MARGIN = 0.5;
type Peak = { height: number; waypointIndex: number };
// Geometry is immutable. Changing the ceiling or another obstacle does not
// require resampling a line. Keep open and closed versions separate.
const peaks = new WeakMap<
  PolylineShape["points"],
  { open?: Peak; closed?: Peak }
>();

function peakOf(line: PolylineShape) {
  const { points, closed } = line;
  const key = closed ? "closed" : "open";
  const cache = peaks.get(points) ?? {};
  if (cache[key]) return cache[key];

  const shaped = points.some((p) => isTurn(p) || hasFlow(p) || hasPassage(p));
  cache[key] = shaped ? profilePeak(line) : getSplinePeak(points, !!closed, 18);
  peaks.set(points, cache);
  return cache[key];
}

// Turns, passages and pulled lines share their XYZ samples with the profile.
function profilePeak(line: PolylineShape) {
  const segments = getPolyline2DDerived(line).smoothSegmentPoints;
  let height = 0,
    waypointIndex = 0;
  for (const [i, row] of segments.entries()) {
    for (let j = 0; j < row.length; j++) {
      const z = row[j].z ?? 0;
      if (z > height) {
        height = z;
        waypointIndex =
          (j * 2 < row.length - 1 ? i : i + 1) % line.points.length;
      }
    }
  }
  return { height, waypointIndex };
}

export function getHeadroom(line: PolylineShape, ceiling?: number) {
  if (
    ceiling === undefined ||
    !Number.isFinite(ceiling) ||
    ceiling <= 0 ||
    line.points.length < 2
  )
    return null;
  let { height, waypointIndex } = peakOf(line);
  // Start-line altitude interpolates monotonically between controls. Its
  // final point is replaced by the start gate, already sampled above.
  const lead = line.closed && line.leadIn?.points;
  if (lead)
    for (let i = 0; i < lead.length - 1; i++) {
      const z = lead[i].z ?? 0;
      if (z > height) {
        height = z;
        waypointIndex = 0;
      }
    }
  const free = ceiling - height;
  return {
    ceiling,
    height,
    free,
    waypointIndex,
    warning: free <= CEILING_MARGIN,
  };
}
