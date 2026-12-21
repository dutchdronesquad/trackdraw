import type { PolylinePoint as Point } from "@/lib/types";
import { fitDraft } from "@/lib/track/flow-fit";
import { smoothPolylinePointSegments } from "@/lib/track/geometry";
import { isTurn, MIN_TURN_RADIUS } from "@/lib/track/turns";

export function alignDraftPoint(
  raw: Point,
  snapped: Point,
  last: Point | undefined,
  ppm: number,
  enabled: boolean
) {
  const alignX = enabled && !!last && Math.abs(raw.x - last.x) * ppm <= 6;
  const alignY = enabled && !!last && Math.abs(raw.y - last.y) * ppm <= 6;
  return {
    x: alignX ? last!.x : snapped.x,
    y: alignY ? last!.y : snapped.y,
    z: last?.z ?? 0,
    alignX,
    alignY,
  };
}
export function draftRadius(distancePx: number, ppm: number, touch: boolean) {
  if (distancePx < (touch ? 8 : 4)) return undefined;
  return Math.min(
    100,
    Math.max(MIN_TURN_RADIUS, Math.round((distancePx / ppm) * 10) / 10)
  );
}
export function finishDraft(points: Point[], closed: boolean) {
  const last = points.at(-1);
  if (closed || !last?.turnRadius) return points;
  const next = points.slice();
  const end = { ...last };
  delete end.turnRadius;
  next[next.length - 1] = end;
  return next;
}

function pixels(
  segments: Point[][],
  ppm: number,
  from = 0,
  to = segments.length
) {
  const values: number[] = [];
  for (let i = from; i < to; i++) {
    const row = segments[i];
    for (let j = i === from ? 0 : 1; j < row.length; j++)
      values.push(row[j].x * ppm, row[j].y * ppm);
  }
  return values;
}

// Prepare once per placed point. Keep the stable prefix out of pointer updates.
// Two preceding knots give the local fit context. Adjacent fixed radii share
// trim, so keep that run together and join at a waypoint outside the arcs.
export function prepareDraftPreview(
  points: Point[],
  fitted: Point[],
  ppm: number,
  source?: { points: Point[]; closed?: boolean } | null
) {
  let join = Math.max(0, points.length - 2);
  while (join > 0 && isTurn(points[join])) join--;
  const start = Math.max(0, join - 2);
  const tail = points.slice(start);
  const original = source
    ? { ...source, points: source.points.slice(start) }
    : null;
  const prefix = join
    ? pixels(
        smoothPolylinePointSegments(fitted, { samplesPerSegment: 18 }),
        ppm,
        0,
        join
      )
    : [];
  return (end: Point) => {
    const next = fitDraft([...tail, end], false, original);
    const segments = smoothPolylinePointSegments(next, {
      samplesPerSegment: 18,
    });
    return {
      prefix,
      incoming: pixels(segments, ppm, join - start, segments.length - 1),
      outgoing: pixels(segments, ppm, segments.length - 1),
    };
  };
}

export function previewLoop(
  points: Point[],
  ppm: number,
  source?: { points: Point[]; closed?: boolean } | null
) {
  const segments = smoothPolylinePointSegments(fitDraft(points, true, source), {
    closed: true,
    samplesPerSegment: 18,
  });
  return {
    prefix: [],
    incoming: pixels(segments, ppm, 0, segments.length - 1),
    outgoing: pixels(segments, ppm, segments.length - 1),
  };
}
