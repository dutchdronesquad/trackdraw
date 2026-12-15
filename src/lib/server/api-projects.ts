import "@tanstack/react-start/server-only";

import { getDesignShapes } from "@/lib/track/design";
import {
  getObstacleNumberingReport,
  isNumberedObstacle,
} from "@/lib/track/obstacleNumbering";
import {
  getOverlayPrepReport,
  type OverlayPrepIssue,
  type OverlayPrepTimingPoint,
} from "@/lib/track/overlay-prep";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { getDesignTimingMarkers } from "@/lib/track/timing";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import { VIEWER_SNAPSHOT_SCHEMA } from "@trackdraw/schema/snapshot/types";
import type {
  StoredProject,
  StoredProjectSummary,
} from "@/lib/server/projects";
import type { PolylineShape, Shape, TrackDesign } from "@/lib/types";

const OVERLAY_ASSUMED_SPEED_MPS = 10;
const OVERLAY_ESTIMATE_ROUNDING_MS = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toSnakeCaseKey(key: string) {
  return key.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);
}

function toSnakeCaseValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(toSnakeCaseValue);
  }

  if (!isRecord(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      toSnakeCaseKey(key),
      toSnakeCaseValue(entry),
    ])
  );
}

export function toApiProjectSummaryLight(
  project: Omit<StoredProjectSummary, "ownerUserId">
) {
  return {
    type: "project" as const,
    id: project.id,
    title: project.title,
    field: {
      width: project.fieldWidth ?? 0,
      height: project.fieldHeight ?? 0,
      unit: "m" as const,
    },
    shape_count: project.shapeCount,
    created_at: project.createdAt,
    updated_at: project.updatedAt,
  };
}

export function toApiProjectSummary(
  project: Omit<StoredProject, "ownerUserId">
) {
  return {
    type: "project" as const,
    id: project.id,
    title: project.title,
    field: {
      width: project.fieldWidth ?? project.design.field.width,
      height: project.fieldHeight ?? project.design.field.height,
      unit: "m" as const,
    },
    shape_count: project.shapeCount,
    created_at: project.createdAt,
    updated_at: project.updatedAt,
  };
}

export function toApiTrackShape(shape: Shape) {
  const {
    locked: _locked,
    frontOffsetDeg: _frontOffsetDeg,
    meta: _meta,
    ...shapeData
  } = shape;
  return toSnakeCaseValue(shapeData) as Record<string, unknown>;
}

function toApiPoint(point: { x: number; y: number; z?: number }) {
  return {
    x: point.x,
    y: point.y,
    ...(typeof point.z === "number" ? { z: point.z } : {}),
  };
}

function getPrimaryRoute(design: TrackDesign) {
  return (
    getDesignShapes(design).find(
      (shape): shape is PolylineShape =>
        shape.kind === "polyline" && shape.points.length >= 2
    ) ?? null
  );
}

function getPointSequenceLength(points: Array<{ x: number; y: number }>) {
  let length = 0;

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    length += Math.hypot(end.x - start.x, end.y - start.y);
  }

  return length;
}

function getOverlayDurationEstimate(routeLength: number) {
  if (!Number.isFinite(routeLength) || routeLength <= 0) {
    return null;
  }

  const rawLapMs = (routeLength / OVERLAY_ASSUMED_SPEED_MPS) * 1000;

  return {
    estimated_lap_ms:
      Math.round(rawLapMs / OVERLAY_ESTIMATE_ROUNDING_MS) *
      OVERLAY_ESTIMATE_ROUNDING_MS,
    route_length_m: routeLength,
    assumed_speed_mps: OVERLAY_ASSUMED_SPEED_MPS,
    source: "trackdraw_default" as const,
    confidence: "low" as const,
  };
}

function projectPointOntoRoute(
  point: { x: number; y: number },
  routePoints: Array<{ x: number; y: number }>,
  routeLength: number
) {
  if (routePoints.length < 2 || routeLength <= 0) {
    return null;
  }

  let bestDistance = Number.POSITIVE_INFINITY;
  let bestDistanceAlongRoute = 0;
  let bestProjectedPoint = routePoints[0];
  let runningLength = 0;

  for (let index = 1; index < routePoints.length; index += 1) {
    const start = routePoints[index - 1];
    const end = routePoints[index];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const segmentLength = Math.sqrt(lengthSquared);

    if (lengthSquared <= 1e-9) {
      continue;
    }

    const segmentProgress = Math.max(
      0,
      Math.min(
        1,
        ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared
      )
    );
    const projectedPoint = {
      x: start.x + dx * segmentProgress,
      y: start.y + dy * segmentProgress,
    };
    const distance = Math.hypot(
      point.x - projectedPoint.x,
      point.y - projectedPoint.y
    );
    const distanceAlongRoute = runningLength + segmentLength * segmentProgress;

    if (distance < bestDistance) {
      bestDistance = distance;
      bestDistanceAlongRoute = distanceAlongRoute;
      bestProjectedPoint = projectedPoint;
    }

    runningLength += segmentLength;
  }

  if (!Number.isFinite(bestDistance)) {
    return null;
  }

  return {
    distance_m: bestDistanceAlongRoute,
    progress: bestDistanceAlongRoute / routeLength,
    x: bestProjectedPoint.x,
    y: bestProjectedPoint.y,
    offset_m: bestDistance,
  };
}

function toOverlayObstacle(
  shape: Shape,
  routeNumber: number | null,
  routePosition: ReturnType<typeof projectPointOntoRoute>
) {
  const base = {
    id: shape.id,
    kind: shape.kind,
    name: shape.name ?? null,
    x: shape.x,
    y: shape.y,
    rotation: shape.rotation,
    route_number: routeNumber,
    route_position: routePosition,
  };

  switch (shape.kind) {
    case "gate":
      return {
        ...base,
        width: shape.width,
        height: shape.height,
        ...(shape.frameProfile
          ? {
              frame_profile: shape.frameProfile,
              frame_thickness: shape.thick ?? 0.03,
              floor_to_opening: shape.elevation ?? shape.thick ?? 0.03,
            }
          : {}),
      };
    case "ladder":
      return {
        ...base,
        width: shape.width,
        height: shape.height,
        rungs: shape.rungs,
        elevation: shape.elevation ?? 0,
      };
    case "tower":
      return {
        ...base,
        width: shape.width,
        height: shape.height,
        levels: shape.levels ?? 1,
        elevation: shape.elevation ?? 0,
      };
    case "divegate":
      return {
        ...base,
        width: shape.width,
        tilt: shape.tilt ?? 0,
        elevation: shape.elevation ?? 3,
      };
    default:
      return base;
  }
}

function toApiOverlayPrepIssue(issue: OverlayPrepIssue) {
  return {
    type: issue.type,
    severity: issue.severity,
    ...(issue.shapeId ? { shape_id: issue.shapeId } : {}),
    ...(issue.shapeIds ? { shape_ids: issue.shapeIds } : {}),
    ...(issue.routeId ? { route_id: issue.routeId } : {}),
    ...(issue.timingId ? { timing_id: issue.timingId } : {}),
    ...(typeof issue.distance === "number"
      ? { distance_m: issue.distance }
      : {}),
    ...(typeof issue.tolerance === "number"
      ? { tolerance_m: issue.tolerance }
      : {}),
  };
}

function toApiOverlayPrepTimingPoint(point: OverlayPrepTimingPoint) {
  return {
    shape_id: point.shapeId,
    role: point.role,
    timing_id: point.timingId ?? null,
    title: point.title,
    path_distance_m: point.pathDistance,
    projected_point: point.projectedPoint,
    route_distance_m: point.routeDistance,
    route_progress: point.routeProgress,
  };
}

function getSplitIndexByShapeId(timingPoints: OverlayPrepTimingPoint[]) {
  return new Map(
    timingPoints
      .filter((point) => point.role === "split")
      .map((point, index) => [point.shapeId, index])
  );
}

export function toApiTrackHeader(project: Omit<StoredProject, "ownerUserId">) {
  const shapes = getDesignShapes(project.design);

  return {
    type: "track" as const,
    schema: "trackdraw.track.v1" as const,
    source: {
      type: "project" as const,
      id: project.id,
    },
    title: project.title,
    field: {
      width: project.design.field.width,
      height: project.design.field.height,
      origin: project.design.field.origin,
      unit: "m" as const,
    },
    shape_count: shapes.length,
    timing_markers: getDesignTimingMarkers(project.design).map((marker) => ({
      shape_id: marker.shape.id,
      role: marker.marker.role,
      timing_id: marker.marker.timingId ?? null,
      title: marker.title,
    })),
    updated_at: project.designUpdatedAt,
  };
}

export function toApiTrackPackage(project: Omit<StoredProject, "ownerUserId">) {
  return {
    ...toApiTrackHeader(project),
    shapes: getDesignShapes(project.design).map(toApiTrackShape),
  };
}

/**
 * The API path's half of the "shared snapshot builder used by both manual
 * export and the API route" requirement (issue #860): the browser export
 * path calls toViewerDesignSnapshot(design) directly, this serializer calls
 * the same function and snake-cases the result for the wire, following the
 * same type/schema/source/title/updated_at envelope convention as
 * toApiTrackPackage/toApiOverlayPackage above.
 */
export function toApiViewerSnapshotPackage(
  project: Omit<StoredProject, "ownerUserId">
) {
  const snapshot = toViewerDesignSnapshot(project.design);

  return {
    type: "viewer_snapshot" as const,
    schema: VIEWER_SNAPSHOT_SCHEMA,
    source: {
      type: "project" as const,
      id: project.id,
    },
    title: project.title,
    updated_at: project.designUpdatedAt,
    snapshot_id: snapshot.snapshotId,
    required_viewer: toSnakeCaseValue(snapshot.requiredViewer),
    design: {
      version: snapshot.design.version,
      title: snapshot.design.title,
      field: toSnakeCaseValue(snapshot.design.field),
      shapes: snapshot.design.shapes.map(toSnakeCaseValue),
      ...(snapshot.design.appearances
        ? { appearances: toSnakeCaseValue(snapshot.design.appearances) }
        : {}),
      updated_at: snapshot.design.updatedAt,
    },
    assets: snapshot.assets.map(toSnakeCaseValue),
  };
}

export function toApiOverlayPackage(
  project: Omit<StoredProject, "ownerUserId">
) {
  const route = getPrimaryRoute(project.design);
  const routeMetrics = route ? getPolyline2DDerived(route) : null;
  const routePoints = routeMetrics?.smoothPoints ?? [];
  const routeLength = getPointSequenceLength(routePoints);
  const obstacleReport = getObstacleNumberingReport(project.design);
  const shapes = getDesignShapes(project.design);
  const routeObstacles = shapes.filter(isNumberedObstacle);
  const overlayPrepReport = getOverlayPrepReport(project.design);
  const splitIndexByShapeId = getSplitIndexByShapeId(
    overlayPrepReport.timingPoints
  );

  return {
    type: "overlay_track" as const,
    schema: "trackdraw.overlay.v1" as const,
    source: {
      type: "project" as const,
      id: project.id,
    },
    title: project.title,
    field: {
      width: project.design.field.width,
      height: project.design.field.height,
      origin: project.design.field.origin,
      unit: "m" as const,
    },
    route: route
      ? {
          shape_id: route.id,
          closed: Boolean(route.closed),
          length_m: routeLength,
          waypoints: route.points.map(toApiPoint),
          sampled_points: routePoints,
        }
      : null,
    route_status: obstacleReport.status,
    duration_estimate: getOverlayDurationEstimate(routeLength),
    route_obstacles: routeObstacles.map((shape) =>
      toOverlayObstacle(
        shape,
        obstacleReport.obstacleNumberMap.get(shape.id) ?? null,
        projectPointOntoRoute(shape, routePoints, routeLength)
      )
    ),
    timing_markers: getDesignTimingMarkers(project.design).map((marker) => ({
      shape_id: marker.shape.id,
      role: marker.marker.role,
      timing_id: marker.marker.timingId ?? null,
      split_index: splitIndexByShapeId.get(marker.shape.id) ?? null,
      title: marker.title,
      position: {
        x: marker.shape.x,
        y: marker.shape.y,
      },
      route_position: projectPointOntoRoute(
        marker.shape,
        routePoints,
        routeLength
      ),
    })),
    readiness: {
      status: overlayPrepReport.status,
      race_route_id: overlayPrepReport.raceRouteId,
      route_length_m: overlayPrepReport.routeLength,
      issues: overlayPrepReport.issues.map(toApiOverlayPrepIssue),
      timing_points: overlayPrepReport.timingPoints.map((point) => ({
        ...toApiOverlayPrepTimingPoint(point),
        split_index: splitIndexByShapeId.get(point.shapeId) ?? null,
      })),
    },
    updated_at: project.designUpdatedAt,
  };
}
