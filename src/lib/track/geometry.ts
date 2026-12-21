import { alignPassages, hasPassage } from "./passage-curve";
import { flowSample, hasFlow, FLOW_STEPS } from "./flow-segment";
import { isTurn, turnSegments } from "./turns";
import type { PolylinePoint, PolylineShape } from "../types";

export function distance2D(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = a.x - b.x,
    dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function elevationSamples(
  path: PolylineShape
): Array<{ d: number; z: number }> {
  let d = 0;
  const out: Array<{ d: number; z: number }> = [];
  const pts = path.points;
  if (pts.length === 0) return out;
  out.push({ d: 0, z: pts[0].z ?? 0 });
  for (let i = 1; i < pts.length; i++) {
    d += distance2D(pts[i - 1], pts[i]);
    out.push({ d, z: pts[i].z ?? 0 });
  }
  return out;
}

export function totalLength2D(path: PolylineShape): number {
  return elevationSamples(path).at(-1)?.d ?? 0;
}

interface SmoothPolylineOptions {
  alpha?: number;
  closed?: boolean;
  dimensions?: "2d" | "3d";
  samplesPerSegment?: number;
}

function normalizeSmoothOptions(
  samplesPerSegmentOrOptions?: number | SmoothPolylineOptions
): Required<SmoothPolylineOptions> {
  if (typeof samplesPerSegmentOrOptions === "number") {
    return {
      alpha: 0.5,
      closed: false,
      dimensions: "2d",
      samplesPerSegment: samplesPerSegmentOrOptions,
    };
  }

  return {
    alpha: samplesPerSegmentOrOptions?.alpha ?? 0.5,
    closed: samplesPerSegmentOrOptions?.closed ?? false,
    dimensions: samplesPerSegmentOrOptions?.dimensions ?? "2d",
    samplesPerSegment: samplesPerSegmentOrOptions?.samplesPerSegment ?? 8,
  };
}

function getWrappedPoint<T>(points: T[], index: number, closed: boolean): T {
  if (closed) {
    const wrappedIndex =
      ((index % points.length) + points.length) % points.length;
    return points[wrappedIndex];
  }

  return points[Math.max(0, Math.min(points.length - 1, index))];
}

function extrapolatePoint(
  anchor: PolylinePoint,
  neighbor: PolylinePoint
): PolylinePoint {
  return {
    x: anchor.x * 2 - neighbor.x,
    y: anchor.y * 2 - neighbor.y,
    z: (anchor.z ?? 0) * 2 - (neighbor.z ?? 0),
  };
}

function getControlPoint(
  points: PolylinePoint[],
  index: number,
  closed: boolean
): PolylinePoint {
  if (closed) return getWrappedPoint(points, index, true);

  if (index < 0) {
    return extrapolatePoint(points[0], points[1] ?? points[0]);
  }

  if (index >= points.length) {
    return extrapolatePoint(
      points[points.length - 1],
      points[points.length - 2] ?? points[points.length - 1]
    );
  }

  return points[index];
}

function chordLength(
  a: PolylinePoint,
  b: PolylinePoint,
  alpha: number,
  dimensions: "2d" | "3d"
): number {
  const distance =
    dimensions === "3d"
      ? Math.hypot(b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0))
      : distance2D(a, b);
  return Math.max(distance ** alpha, 1e-4);
}

function interpolateChannel(
  t: number,
  t0: number,
  t1: number,
  t2: number,
  t3: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number
): number {
  const safeLerp = (
    startT: number,
    endT: number,
    startValue: number,
    endValue: number
  ) => {
    const span = endT - startT;
    if (Math.abs(span) < 1e-6) return startValue;
    return ((endT - t) / span) * startValue + ((t - startT) / span) * endValue;
  };

  const a1 = safeLerp(t0, t1, p0, p1);
  const a2 = safeLerp(t1, t2, p1, p2);
  const a3 = safeLerp(t2, t3, p2, p3);
  const b1 = safeLerp(t0, t2, a1, a2);
  const b2 = safeLerp(t1, t3, a2, a3);
  return safeLerp(t1, t2, b1, b2);
}

// Plain splines use 3D chord lengths, unlike the plan-view profile.
// Sample only Z and compute knots once per leg, without allocating XYZ rows.
export function getSplinePeak(
  points: PolylinePoint[],
  closed: boolean,
  steps: number
) {
  let height = 0,
    waypointIndex = 0;
  for (let i = 0; i < points.length; i++) {
    const z = points[i].z ?? 0;
    if (z > height) {
      height = z;
      waypointIndex = i;
    }
  }
  if (points.length >= 3) {
    for (let i = 0; i < getSegmentCount(points, closed); i++) {
      const a = getControlPoint(points, i - 1, closed),
        b = points[i],
        c = getControlPoint(points, i + 1, closed),
        d = getControlPoint(points, i + 2, closed);
      const t1 = chordLength(a, b, 0.5, "3d"),
        t2 = t1 + chordLength(b, c, 0.5, "3d"),
        t3 = t2 + chordLength(c, d, 0.5, "3d");
      for (let j = 1; j < steps; j++) {
        const z = interpolateChannel(
          t1 + (t2 - t1) * (j / steps),
          0,
          t1,
          t2,
          t3,
          a.z ?? 0,
          b.z ?? 0,
          c.z ?? 0,
          d.z ?? 0
        );
        if (z > height) {
          height = z;
          waypointIndex = (j * 2 < steps ? i : i + 1) % points.length;
        }
      }
    }
  }
  return { height, waypointIndex };
}

function sampleCatmullRomPoint(
  t: number,
  p0: PolylinePoint,
  p1: PolylinePoint,
  p2: PolylinePoint,
  p3: PolylinePoint,
  alpha: number,
  dimensions: "2d" | "3d"
) {
  const t0 = 0;
  const t1 = t0 + chordLength(p0, p1, alpha, dimensions);
  const t2 = t1 + chordLength(p1, p2, alpha, dimensions);
  const t3 = t2 + chordLength(p2, p3, alpha, dimensions);
  const sampleT = t1 + (t2 - t1) * t;

  return {
    x: interpolateChannel(sampleT, t0, t1, t2, t3, p0.x, p1.x, p2.x, p3.x),
    y: interpolateChannel(sampleT, t0, t1, t2, t3, p0.y, p1.y, p2.y, p3.y),
    z: interpolateChannel(
      sampleT,
      t0,
      t1,
      t2,
      t3,
      p0.z ?? 0,
      p1.z ?? 0,
      p2.z ?? 0,
      p3.z ?? 0
    ),
  };
}

function getClosedPolylinePoints(points: PolylinePoint[]): PolylinePoint[] {
  if (!points.length) return [];
  return [...points, { ...points[0] }];
}

function getSegmentCount(points: PolylinePoint[], closed: boolean): number {
  if (points.length < 2) return 0;
  return closed ? points.length : points.length - 1;
}

function smoothPolylinePoints(
  points: PolylinePoint[],
  samplesPerSegmentOrOptions?: number | SmoothPolylineOptions
) {
  const { alpha, closed, dimensions, samplesPerSegment } =
    normalizeSmoothOptions(samplesPerSegmentOrOptions);

  if (points.length < 2) return points.map((point) => ({ ...point }));
  if (points.length < 3 && !points.some(hasFlow) && !points.some(hasPassage)) {
    return (closed ? getClosedPolylinePoints(points) : points).map((point) => ({
      ...point,
    }));
  }

  if (points.some(isTurn) || points.some(hasFlow) || points.some(hasPassage))
    return smoothPolylinePointSegments(
      points,
      samplesPerSegmentOrOptions
    ).flatMap((segment, i) => (i ? segment.slice(1) : segment));
  const segmentCount = getSegmentCount(points, closed);
  const result: PolylinePoint[] = [];

  for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
    const p0 = getControlPoint(points, segmentIndex - 1, closed);
    const p1 = getControlPoint(points, segmentIndex, closed);
    const p2 = getControlPoint(points, segmentIndex + 1, closed);
    const p3 = getControlPoint(points, segmentIndex + 2, closed);

    for (
      let sampleIndex = segmentIndex === 0 ? 0 : 1;
      sampleIndex < samplesPerSegment;
      sampleIndex += 1
    ) {
      result.push(
        sampleCatmullRomPoint(
          sampleIndex / samplesPerSegment,
          p0,
          p1,
          p2,
          p3,
          alpha,
          dimensions
        )
      );
    }
  }

  result.push(...(closed ? [{ ...points[0] }] : [{ ...points.at(-1)! }]));
  return result;
}

export function smoothPolylinePointSegments(
  points: PolylinePoint[],
  samplesPerSegmentOrOptions?: number | SmoothPolylineOptions
) {
  const { alpha, closed, dimensions, samplesPerSegment } =
    normalizeSmoothOptions(samplesPerSegmentOrOptions);

  if (points.length < 2) return [];
  if (points.length < 3 && !points.some(hasFlow) && !points.some(hasPassage)) {
    const basePoints = closed ? getClosedPolylinePoints(points) : points;
    const segments: PolylinePoint[][] = [];
    for (let index = 1; index < basePoints.length; index += 1) {
      segments.push([{ ...basePoints[index - 1] }, { ...basePoints[index] }]);
    }
    return segments;
  }

  const hasTurns = points.some(isTurn);
  const shaped = points.some(hasFlow) || points.some(hasPassage);
  const segmentCount = getSegmentCount(points, closed);
  const segments: PolylinePoint[][] = [];

  for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
    const p0 = getControlPoint(points, segmentIndex - 1, closed);
    const p1 = getControlPoint(points, segmentIndex, closed);
    const p2 = getControlPoint(points, segmentIndex + 1, closed);
    const p3 = getControlPoint(points, segmentIndex + 2, closed);
    const segmentPoints: PolylinePoint[] = [];
    const flow = hasFlow(p1);
    const steps = flow ? FLOW_STEPS : samplesPerSegment;
    if (flow && points.length === 2) {
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        segmentPoints.push({
          ...flowSample(p1, p2, t),
          z: (p1.z ?? 0) * (1 - t) + (p2.z ?? 0) * t,
        });
      }
      segments.push(segmentPoints);
      continue;
    }

    for (let sampleIndex = 0; sampleIndex < steps; sampleIndex += 1) {
      segmentPoints.push(
        sampleCatmullRomPoint(
          sampleIndex / steps,
          p0,
          p1,
          p2,
          p3,
          alpha,
          hasTurns || shaped ? "2d" : dimensions
        )
      );
    }

    if (flow)
      for (let k = 0; k < steps; k++)
        Object.assign(segmentPoints[k], flowSample(p1, p2, k / steps));
    segmentPoints.push({ x: p2.x, y: p2.y, z: p2.z });
    segments.push(segmentPoints);
  }

  const rows = hasTurns ? turnSegments(points, closed, segments) : segments;
  return points.some(hasPassage) ? alignPassages(points, rows) : rows;
}

function withClosedPoint<T extends { x: number; y: number }>(
  points: T[],
  closed: boolean
) {
  if (!closed || !points.length) return points;
  return [...points, { ...points[0] }];
}

export function smoothPolyline(
  points: PolylinePoint[],
  samplesPerSegmentOrOptions?: number | SmoothPolylineOptions
): Array<{ x: number; y: number }> {
  return smoothPolylinePoints(points, samplesPerSegmentOrOptions).map(
    ({ x, y }) => ({ x, y })
  );
}

export function getPolyline2DPoints(
  points: PolylinePoint[],
  options?: SmoothPolylineOptions & { smooth?: boolean }
): Array<{ x: number; y: number }> {
  const smooth = options?.smooth ?? true;
  const closed = options?.closed ?? false;

  if (!smooth) {
    return withClosedPoint(
      points.map(({ x, y }) => ({ x, y })),
      closed
    );
  }

  return smoothPolyline(points, options);
}

export function getPolylineSegment2DPoints(
  points: PolylinePoint[],
  options?: SmoothPolylineOptions & { smooth?: boolean }
): Array<Array<{ x: number; y: number }>> {
  const smooth = options?.smooth ?? true;
  const closed = options?.closed ?? false;

  if (!smooth) {
    const basePoints = withClosedPoint(
      points.map(({ x, y }) => ({ x, y })),
      closed
    );
    const segments: Array<Array<{ x: number; y: number }>> = [];
    for (let index = 1; index < basePoints.length; index += 1) {
      segments.push([basePoints[index - 1], basePoints[index]]);
    }
    return segments;
  }

  return smoothPolylinePointSegments(points, options).map((segment) =>
    segment.map(({ x, y }) => ({ x, y }))
  );
}

export function polylineLength(points: PolylinePoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distance2D(points[i - 1], points[i]);
  }
  return total;
}

function polylineLength3D(points: PolylinePoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y,
      (points[i].z ?? 0) - (points[i - 1].z ?? 0)
    );
  }
  return total;
}

export function getAdaptiveCurveSegments(
  points: PolylinePoint[],
  density = 6
): number {
  if (points.length < 2) return 0;

  const getTurnWeight = (
    prev: PolylinePoint,
    current: PolylinePoint,
    next: PolylinePoint
  ) => {
    const ax = current.x - prev.x;
    const ay = current.y - prev.y;
    const az = (current.z ?? 0) - (prev.z ?? 0);
    const bx = next.x - current.x;
    const by = next.y - current.y;
    const bz = (next.z ?? 0) - (current.z ?? 0);
    const aLen = Math.hypot(ax, ay, az);
    const bLen = Math.hypot(bx, by, bz);
    if (aLen < 1e-4 || bLen < 1e-4) return 0;

    const dot = (ax * bx + ay * by + az * bz) / (aLen * bLen);
    const clampedDot = Math.max(-1, Math.min(1, dot));
    const turnAngle = Math.acos(clampedDot);
    const turnStrength = turnAngle / Math.PI;
    const localScale = Math.min((aLen + bLen) / 2, 6);
    return turnStrength * localScale;
  };

  const length = polylineLength3D(points);
  const byLength = Math.round(length * density);
  const byPoints = (points.length - 1) * 16;
  let turnBonus = 0;

  for (let index = 1; index < points.length - 1; index += 1) {
    turnBonus += getTurnWeight(
      points[index - 1],
      points[index],
      points[index + 1]
    );
  }

  const byTurns = Math.round(turnBonus * density * 1.8);
  return Math.max(32, Math.min(360, Math.max(byLength, byPoints, byTurns)));
}

export function smoothPolyline3D(
  points: PolylinePoint[],
  samplesPerSegmentOrOptions?: number | SmoothPolylineOptions
): Array<{ x: number; y: number; z: number }> {
  const options =
    typeof samplesPerSegmentOrOptions === "number"
      ? {
          dimensions: "3d" as const,
          samplesPerSegment: samplesPerSegmentOrOptions,
        }
      : { ...samplesPerSegmentOrOptions, dimensions: "3d" as const };

  return smoothPolylinePoints(points, options).map(({ x, y, z }) => ({
    x,
    y,
    z: z ?? 0,
  }));
}

export function getPolylineSegment3DPoints(
  points: PolylinePoint[],
  samplesPerSegmentOrOptions?: number | SmoothPolylineOptions
): Array<Array<{ x: number; y: number; z: number }>> {
  const options =
    typeof samplesPerSegmentOrOptions === "number"
      ? {
          dimensions: "3d" as const,
          samplesPerSegment: samplesPerSegmentOrOptions,
        }
      : { ...samplesPerSegmentOrOptions, dimensions: "3d" as const };

  return smoothPolylinePointSegments(points, options).map((segment) =>
    segment.map(({ x, y, z }) => ({
      x,
      y,
      z: z ?? 0,
    }))
  );
}

export function getPolylineArrowMarkers(
  points: PolylinePoint[],
  spacing: number,
  options?: SmoothPolylineOptions
): Array<{ x: number; y: number; angle: number }> {
  const closed = options?.closed ?? false;
  const smoothPoints = getPolyline2DPoints(points, {
    ...options,
    closed,
    smooth: true,
  });

  return arrowMarkersAlongCurve(smoothPoints, spacing, closed);
}

// The renderer already has the sampled curve. Reuse it during live edits.
export function arrowMarkersAlongCurve(
  smoothPoints: { x: number; y: number }[],
  spacing: number,
  closed: boolean
) {
  if (smoothPoints.length < 2 || spacing <= 0) return [];

  const distances = [0];
  for (let index = 1; index < smoothPoints.length; index += 1) {
    distances.push(
      distances[index - 1] +
        distance2D(smoothPoints[index - 1], smoothPoints[index])
    );
  }

  const totalLength = distances.at(-1) ?? 0;
  if (totalLength < spacing) return [];

  const startOffset = closed ? spacing / 2 : spacing;
  const markers: Array<{ x: number; y: number; angle: number }> = [];

  let segmentIndex = 1;
  for (let target = startOffset; target < totalLength; target += spacing) {
    while (
      segmentIndex < distances.length &&
      distances[segmentIndex] < target
    ) {
      segmentIndex += 1;
    }

    if (segmentIndex >= smoothPoints.length) break;

    const prev = smoothPoints[segmentIndex - 1];
    const next = smoothPoints[segmentIndex];
    const segmentStart = distances[segmentIndex - 1];
    const segmentEnd = distances[segmentIndex];
    const span = Math.max(segmentEnd - segmentStart, 1e-6);
    const t = (target - segmentStart) / span;
    const x = prev.x + (next.x - prev.x) * t;
    const y = prev.y + (next.y - prev.y) * t;
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);

    markers.push({ x, y, angle });
  }

  return markers;
}
