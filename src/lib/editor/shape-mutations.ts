import { fitRaceLine } from "@/lib/track/flow-fit";
import { reverseFlow, splitFlow } from "@/lib/track/flow-segment";
import { nanoid } from "nanoid";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { getShapeGroupId } from "@/lib/track/shape-groups";
import type {
  PolylinePoint,
  PolylineShape,
  Shape,
  TrackDesign,
} from "@/lib/types";

export type ArrangeShapesMode =
  | "align-horizontal"
  | "align-vertical"
  | "distribute-horizontal"
  | "distribute-vertical";

function reversePolyline(path: PolylineShape): PolylineShape {
  return {
    ...path,
    points: reverseFlow(path.points, path.closed),
  };
}

function endpointDistance(
  a: { x: number; y: number },
  b: { x: number; y: number }
) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function getPolylineAnchor(path: PolylineShape) {
  if (!path.points.length) {
    return { x: path.x, y: path.y };
  }

  const totals = path.points.reduce(
    (accumulator, point) => ({
      x: accumulator.x + point.x,
      y: accumulator.y + point.y,
    }),
    { x: 0, y: 0 }
  );

  return {
    x: totals.x / path.points.length,
    y: totals.y / path.points.length,
  };
}

export function applyShapePatch(shape: Shape, patch: Partial<Shape>) {
  if (shape.kind === "polyline") {
    const polyline = shape;
    const nextPatch = { ...patch } as Partial<Shape>;
    const currentAnchor = getPolylineAnchor(polyline);
    const nextX =
      typeof nextPatch.x === "number" ? nextPatch.x : currentAnchor.x;
    const nextY =
      typeof nextPatch.y === "number" ? nextPatch.y : currentAnchor.y;

    if (typeof nextPatch.x === "number" || typeof nextPatch.y === "number") {
      const dx = nextX - currentAnchor.x;
      const dy = nextY - currentAnchor.y;
      if (dx !== 0 || dy !== 0) {
        polyline.points = polyline.points.map((point) => ({
          ...point,
          x: point.x + dx,
          y: point.y + dy,
        }));
      }
      nextPatch.x = 0;
      nextPatch.y = 0;
    }

    const changed = Object.entries(nextPatch).some(([key, value]) => {
      if (key === "x") return currentAnchor.x !== nextX;
      if (key === "y") return currentAnchor.y !== nextY;
      return !Object.is(polyline[key as keyof PolylineShape], value);
    });

    if (!changed) return false;
    Object.assign(polyline, nextPatch);
    if (!polyline.closed && polyline.leadIn) {
      delete polyline.leadIn;
      delete polyline.startFinishId;
    }
    return true;
  }

  const changed = Object.entries(patch).some(
    ([key, value]) => !Object.is(shape[key as keyof Shape], value)
  );
  if (!changed) return false;
  Object.assign(shape, patch);
  return true;
}

function arePolylinePointsEqual(a: PolylinePoint[], b: PolylinePoint[]) {
  if (a.length !== b.length) return false;
  return a.every((point, index) => {
    const other = b[index];
    return (
      point.x === other.x &&
      point.y === other.y &&
      point.turnRadius === other.turnRadius &&
      point.flowGrip === other.flowGrip &&
      point.flow === other.flow &&
      point.passage === other.passage &&
      (point.z ?? 0) === (other.z ?? 0)
    );
  });
}

export function setPolylinePoints(
  shape: Shape | undefined,
  points: PolylinePoint[]
) {
  if (!shape || shape.kind !== "polyline") return false;
  if (arePolylinePointsEqual(shape.points, points)) return false;
  if (shape.points.length === points.length)
    points = points.map((point, i) => {
      const old = shape.points[i];
      return point.passage &&
        old.passage?.obstacleId === point.passage.obstacleId &&
        (point.x !== old.x ||
          point.y !== old.y ||
          point.z !== old.z ||
          point.turnRadius !== old.turnRadius ||
          point.flowGrip !== old.flowGrip)
        ? { ...point, passage: undefined }
        : point;
    });
  shape.points = points;
  return true;
}

export function updatePolylinePoint(
  shape: Shape | undefined,
  index: number,
  patch: Partial<PolylinePoint>
) {
  if (!shape || shape.kind !== "polyline") return false;
  if (index < 0 || index >= shape.points.length) return false;
  const currentPoint = shape.points[index];
  const changed = Object.entries(patch).some(
    ([key, value]) =>
      !Object.is(currentPoint[key as keyof PolylinePoint], value)
  );
  if (!changed) return false;
  shape.points[index] = {
    ...currentPoint,
    ...(currentPoint.passage &&
    ("x" in patch ||
      "y" in patch ||
      "z" in patch ||
      "turnRadius" in patch ||
      "flowGrip" in patch)
      ? { passage: undefined }
      : {}),
    ...patch,
  };
  if ("turnRadius" in patch || "x" in patch || "y" in patch)
    shape.points = fitRaceLine(shape.points, shape.closed);
  return true;
}

export function insertPolylinePoint(
  shape: Shape | undefined,
  index: number,
  point: PolylinePoint
) {
  if (!shape || shape.kind !== "polyline") return false;
  if (index < 0 || index > shape.points.length) return false;
  shape.points.splice(index, 0, splitFlow(shape.points, index, point));
  shape.points = fitRaceLine(shape.points, shape.closed);
  return true;
}

export function removePolylinePoint(shape: Shape | undefined, index: number) {
  if (!shape || shape.kind !== "polyline") return false;
  if (shape.points.length <= 2) return false;
  if (index < 0 || index >= shape.points.length) return false;
  if (index || shape.closed) delete shape.points.at(index - 1)!.flow;
  shape.points.splice(index, 1);
  shape.points = fitRaceLine(shape.points, shape.closed);
  return true;
}

export function appendPolylinePoint(
  shape: Shape | undefined,
  point: PolylinePoint
) {
  if (!shape || shape.kind !== "polyline") return false;
  if (shape.closed && shape.points.length) delete shape.points.at(-1)!.flow;
  shape.points.push(point);
  shape.points = fitRaceLine(shape.points, shape.closed);
  return true;
}

export function reversePolylinePoints(shape: Shape | undefined) {
  if (!shape || shape.kind !== "polyline") return false;
  shape.points = reverseFlow(shape.points, shape.closed);
  if (shape.closed && shape.leadIn && shape.points.length)
    shape.points.unshift(shape.points.pop()!);
  return true;
}

export function rotateShapes(
  shapeById: TrackDesign["shapeById"],
  ids: string[],
  delta: number
) {
  let changed = false;

  for (const id of ids) {
    const shape = shapeById[id];
    if (!shape) continue;
    if (shape.kind === "polyline" || shape.kind === "cone" || shape.locked) {
      continue;
    }
    const nextRotation = (((shape.rotation + delta) % 360) + 360) % 360;
    if (Object.is(shape.rotation, nextRotation)) continue;
    shape.rotation = nextRotation;
    changed = true;
  }

  return changed;
}

export function nudgeShapes(
  shapeById: TrackDesign["shapeById"],
  ids: string[],
  dx: number,
  dy: number
) {
  if (dx === 0 && dy === 0) return false;

  let changed = false;

  for (const id of ids) {
    const shape = shapeById[id];
    if (!shape || shape.locked) continue;
    if (shape.kind === "polyline") {
      shape.points = shape.points.map((point) => ({
        ...point,
        x: point.x + dx,
        y: point.y + dy,
      }));
    } else {
      shape.x += dx;
      shape.y += dy;
    }
    changed = true;
  }

  return changed;
}

export function arrangeShapes(
  shapeById: TrackDesign["shapeById"],
  ids: string[],
  mode: ArrangeShapesMode
) {
  const shapes = ids
    .map((id) => shapeById[id])
    .filter((shape): shape is Exclude<Shape, PolylineShape> =>
      Boolean(shape && shape.kind !== "polyline" && !shape.locked)
    );
  const isDistribution = mode.startsWith("distribute");
  if (shapes.length < (isDistribution ? 3 : 2)) return false;

  const axis = mode.endsWith("horizontal") ? "x" : "y";
  const targetPositions = new Map<string, number>();

  if (isDistribution) {
    const ordered = shapes
      .map((shape, index) => ({ shape, index }))
      .sort((a, b) => a.shape[axis] - b.shape[axis] || a.index - b.index);
    const first = ordered[0].shape[axis];
    const last = ordered.at(-1)!.shape[axis];
    const step = (last - first) / (ordered.length - 1);
    ordered.forEach(({ shape }, index) => {
      targetPositions.set(shape.id, first + step * index);
    });
  } else {
    const target =
      shapes.reduce((total, shape) => total + shape[axis], 0) / shapes.length;
    shapes.forEach((shape) => targetPositions.set(shape.id, target));
  }

  let changed = false;
  for (const shape of shapes) {
    const target = targetPositions.get(shape.id);
    if (target === undefined || Object.is(shape[axis], target)) {
      continue;
    }
    shape[axis] = target;
    changed = true;
  }

  return changed;
}

export function duplicateShapes(design: TrackDesign, ids: string[]) {
  const idSet = new Set(ids);
  if (ids.some((id) => design.shapeById[id]?.locked)) return [];

  const duplicatedGroupIds = new Map<string, string>();
  const toDuplicate = design.shapeOrder
    .filter((id) => idSet.has(id))
    .map((id) => design.shapeById[id])
    .filter((shape): shape is Shape => Boolean(shape));

  return toDuplicate.map((shape) => {
    const groupId = getShapeGroupId(shape);
    const nextGroupId = groupId
      ? (duplicatedGroupIds.get(groupId) ?? nanoid())
      : null;

    if (groupId && nextGroupId) {
      duplicatedGroupIds.set(groupId, nextGroupId);
    }

    if (shape.kind === "polyline") {
      return {
        ...shape,
        id: nanoid(),
        x: 0,
        y: 0,
        ...(shape.leadIn
          ? { leadIn: undefined, startFinishId: undefined }
          : {}),
        points: shape.points.map((point) => ({
          ...point,
          ...(point.passage ? { passage: undefined } : {}),
          x: point.x + 1,
          y: point.y + 1,
        })),
        meta: nextGroupId
          ? { ...shape.meta, groupId: nextGroupId }
          : shape.meta,
        name: shape.name ? `${shape.name} copy` : undefined,
      } satisfies Shape;
    }

    return {
      ...shape,
      id: nanoid(),
      x: shape.x + 1,
      y: shape.y + 1,
      meta: nextGroupId ? { ...shape.meta, groupId: nextGroupId } : shape.meta,
      name: shape.name ? `${shape.name} copy` : undefined,
    } satisfies Shape;
  });
}

export function joinPolylineShapes(
  paths: PolylineShape[]
): PolylineShape | null {
  const openPaths = paths
    .filter((path) => !path.closed && path.points.length >= 2)
    .map((path) => ({
      ...path,
      x: 0,
      y: 0,
      points: path.points.map((point) => ({
        ...point,
        x: point.x + path.x,
        y: point.y + path.y,
      })),
    }));

  if (openPaths.length < 2) return null;

  const remaining = [...openPaths];
  let merged = remaining.shift()!;

  while (remaining.length) {
    const mergedStart = merged.points[0];
    const mergedEnd = merged.points.at(-1)!;
    let bestIndex = 0;
    let bestCandidate = remaining[0];
    let bestOrientation: "append" | "prepend" = "append";
    let bestReverse = false;
    let bestDistance = Number.POSITIVE_INFINITY;

    remaining.forEach((candidate, index) => {
      const candidateStart = candidate.points[0];
      const candidateEnd = candidate.points.at(-1)!;
      const options = [
        {
          distance: endpointDistance(mergedEnd, candidateStart),
          orientation: "append" as const,
          reverse: false,
        },
        {
          distance: endpointDistance(mergedEnd, candidateEnd),
          orientation: "append" as const,
          reverse: true,
        },
        {
          distance: endpointDistance(mergedStart, candidateEnd),
          orientation: "prepend" as const,
          reverse: false,
        },
        {
          distance: endpointDistance(mergedStart, candidateStart),
          orientation: "prepend" as const,
          reverse: true,
        },
      ];

      for (const option of options) {
        if (option.distance < bestDistance) {
          bestDistance = option.distance;
          bestIndex = index;
          bestCandidate = candidate;
          bestOrientation = option.orientation;
          bestReverse = option.reverse;
        }
      }
    });

    const nextPath = bestReverse
      ? reversePolyline(bestCandidate)
      : bestCandidate;
    const nextPoints =
      bestOrientation === "append"
        ? [...merged.points, ...nextPath.points]
        : [...nextPath.points, ...merged.points];

    const dedupedPoints = nextPoints.filter(
      (point, index, all) =>
        index === 0 ||
        endpointDistance(point, all[index - 1]) > 0.001 ||
        Math.abs((point.z ?? 0) - (all[index - 1].z ?? 0)) > 0.001
    );

    for (let i = 1; i < nextPoints.length; i++)
      if (
        nextPoints[i].flow &&
        endpointDistance(nextPoints[i], nextPoints[i - 1]) <= 0.001 &&
        Math.abs((nextPoints[i].z ?? 0) - (nextPoints[i - 1].z ?? 0)) <= 0.001
      )
        nextPoints[i - 1].flow = nextPoints[i].flow;
    merged = {
      ...merged,
      points: dedupedPoints,
      x: 0,
      y: 0,
      showArrows: merged.showArrows || nextPath.showArrows,
      arrowSpacing: Math.min(
        merged.arrowSpacing ?? 15,
        nextPath.arrowSpacing ?? 15
      ),
      strokeWidth: Math.max(
        merged.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH,
        nextPath.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH
      ),
      closed: false,
      locked: false,
    };

    remaining.splice(bestIndex, 1);
  }

  return merged;
}

export function closePolyline(shape: Shape | undefined) {
  if (
    !shape ||
    shape.kind !== "polyline" ||
    shape.closed ||
    shape.points.length < 3
  ) {
    return false;
  }

  shape.closed = true;
  return true;
}
