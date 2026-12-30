import {
  buildSnapIndex,
  getNearbySnapCandidates,
} from "@/lib/canvas/interaction-helpers";
import {
  getMagneticSnapRadiusMeters,
  resolveSnapPosition,
} from "@/lib/canvas/snap";
import type { PolylineShape, Shape } from "@/lib/types";
import { clamp } from "@/lib/utils";

type Point = { x: number; y: number };

export type ShapeDragSnap = "grid" | "obstacle" | "waypoint" | "raceLine";

/** Items may stand well outside the field. Works in any unit. */
export function boundShapeDrag(
  pos: Point,
  field: { width: number; height: number }
): Point {
  return {
    x: clamp(pos.x, -field.width * 2, field.width * 3),
    y: clamp(pos.y, -field.height * 2, field.height * 3),
  };
}

export function getSnapCellSize(gridStep: number) {
  return Math.max(getMagneticSnapRadiusMeters(gridStep) * 2, gridStep * 4);
}

/** Snapping for dragging one item, in metres. Follows the 2D canvas. */
export function createShapeDragResolver({
  field,
  shapes,
  shapeId,
  snap,
}: {
  field: { width: number; height: number; gridStep: number };
  shapes: Shape[];
  shapeId: string;
  snap: boolean;
}) {
  const { gridStep } = field;
  const cellSize = getSnapCellSize(gridStep);
  const index = snap ? buildSnapIndex(shapes, cellSize) : null;
  const lines = shapes.filter(
    (shape): shape is PolylineShape =>
      shape.kind === "polyline" && shape.points.length >= 2
  );

  return (raw: Point): Point & { snap: ShapeDragSnap | null } => {
    const pos = boundShapeDrag(raw, field);
    if (!index) return { ...pos, snap: null };
    const candidates = getNearbySnapCandidates(index, cellSize, pos);
    const snapped = resolveSnapPosition({
      pos,
      snapToGrid: true,
      snapToShapes: true,
      snapToAxisAlignment: false,
      gridStep,
      magneticRadiusMeters: getMagneticSnapRadiusMeters(gridStep),
      candidates,
      routeCandidates: lines,
      excludeIds: [shapeId],
    });
    const same = (point: Point) =>
      Math.hypot(point.x - snapped.x, point.y - snapped.y) < 1e-6;
    const onGrid = (value: number) =>
      Math.abs(value / gridStep - Math.round(value / gridStep)) < 1e-6;
    return {
      ...snapped,
      snap: candidates.some((shape) => shape.id !== shapeId && same(shape))
        ? "obstacle"
        : lines.some((line) => line.points.some(same))
          ? "waypoint"
          : onGrid(snapped.x) && onGrid(snapped.y)
            ? "grid"
            : "raceLine",
    };
  };
}
