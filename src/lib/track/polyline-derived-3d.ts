import { hasPassage } from "./passage-curve";
import { hasFlow } from "./flow-segment";
import { isTurn } from "./turns";
import * as THREE from "three";
import { getAdaptiveCurveSegments, smoothPolyline3D } from "./geometry";
import type { PolylinePoint, PolylineShape } from "../types";

type PolylineCurve3Data = {
  curve: THREE.CatmullRomCurve3;
  segmentCount: number;
};

type Cached3DPolylineMetrics = {
  curveData: PolylineCurve3Data | null;
  previewPoints: [number, number, number][];
};

const polyline3DCache = new WeakMap<
  PolylinePoint[],
  Map<string, Cached3DPolylineMetrics>
>();

function get3DCache(
  points: PolylinePoint[]
): Map<string, Cached3DPolylineMetrics> {
  let cached = polyline3DCache.get(points);
  if (!cached) {
    cached = new Map();
    polyline3DCache.set(points, cached);
  }
  return cached;
}

type CurveOptions = {
  heightOffset?: number;
  samplesPerSegment?: number;
  density?: number;
  seamless?: boolean;
};
function get3DCacheKey(path: PolylineShape, options?: CurveOptions) {
  return [
    path.closed ? 1 : 0,
    options?.seamless ? 1 : 0,
    options?.heightOffset ?? 0,
    options?.samplesPerSegment ?? 18,
    options?.density ?? 12,
  ].join("|");
}

export function getPolylineCurve3Derived(
  path: PolylineShape,
  options?: CurveOptions
): PolylineCurve3Data | null {
  const cache = get3DCache(path.points);
  const cacheKey = get3DCacheKey(path, options);
  const cached = cache.get(cacheKey);
  if (cached) return cached.curveData;

  if (path.points.length < 2) {
    cache.set(cacheKey, { curveData: null, previewPoints: [] });
    return null;
  }

  const closed = path.closed ?? false;
  const heightOffset = options?.heightOffset ?? 0;
  const samplesPerSegment = options?.samplesPerSegment ?? 18;
  const density = options?.density ?? 12;
  const smoothPoints = smoothPolyline3D(path.points, {
    closed,
    samplesPerSegment,
  });
  const baseVectors = smoothPoints.map(
    (point) =>
      new THREE.Vector3(point.x, Math.max(point.z, 0) + heightOffset, point.y)
  );
  const hasTurns =
    path.points.some(isTurn) ||
    path.points.some(hasFlow) ||
    path.points.some(hasPassage);
  // Tangent joins may coincide when a radius consumes the whole straight.
  // Keep the arc samples as controls instead of fitting a second loose spline.
  // For a seamless lap the closed spline supplies the wrap itself.
  // getSpacedPoints would repeat the first control and stall at the seam.
  const useSamples = hasTurns || (closed && options?.seamless);
  const controls = useSamples
    ? baseVectors.filter(
        (v, i) => !i || v.distanceToSquared(baseVectors[i - 1]) > 1e-14
      )
    : baseVectors;
  if (
    useSamples &&
    closed &&
    controls.length > 1 &&
    controls[0].distanceToSquared(controls.at(-1)!) < 1e-14
  )
    controls.pop();
  if (controls.length < 2) return null;
  const baseCurve = new THREE.CatmullRomCurve3(controls, closed, "centripetal");
  // baseCurve may have hundreds of control points; the default arcLengthDivisions
  // of 200 gives <2 samples per segment, causing unevenly-spaced getSpacedPoints
  // which leak through as periodic kinks at segment boundaries.
  const segmentCount = getAdaptiveCurveSegments(smoothPoints, density);
  baseCurve.arcLengthDivisions = Math.min(
    2400,
    Math.max(240, segmentCount * 4)
  );
  const curve = useSamples
    ? baseCurve
    : new THREE.CatmullRomCurve3(
        baseCurve.getSpacedPoints(segmentCount),
        closed,
        "centripetal"
      );
  // Dense laps can have adjacent controls just centimetres apart. Sample
  // each leg evenly when building the cached distance table for export.
  curve.arcLengthDivisions = options?.seamless
    ? Math.max(240, Math.min(16000, controls.length * 10))
    : Math.max(240, segmentCount * 3);

  const next = {
    curveData: { curve, segmentCount },
    previewPoints: (hasTurns ? smoothPoints : path.points).map((point) => [
      point.x,
      Math.max(point.z ?? 0, 0) + heightOffset,
      point.y,
    ]) as [number, number, number][],
  };
  cache.set(cacheKey, next);
  return next.curveData;
}

export function getPolylinePreview3DPoints(
  path: PolylineShape,
  heightOffset = 0
): [number, number, number][] {
  const cache = get3DCache(path.points);
  const cacheKey = get3DCacheKey(path, { heightOffset });
  const cached = cache.get(cacheKey);
  if (cached) return cached.previewPoints;

  getPolylineCurve3Derived(path, { heightOffset });
  return cache.get(cacheKey)?.previewPoints ?? [];
}
