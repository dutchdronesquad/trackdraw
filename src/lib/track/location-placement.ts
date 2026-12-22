import { isOutdoorContext } from "@/lib/track/items/registry";
import { getShapeLocalBounds } from "@/components/canvas/renderers/shape-bounds";
import type { FieldSpec, TrackDesign } from "@/lib/types";
import { getLeadIn } from "./lead-in";

// Use a fixed scale so minimum pixel sizes in the 2D renderer don't become metres.
const ppm = 100;

export function locationPlacement(
  design: TrackDesign,
  field: Pick<FieldSpec, "width" | "height">
) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  function include(x: number, y: number) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  for (const id of design.shapeOrder) {
    const shape = design.shapeById[id];
    // Annotations travel with the course but never displace the flying area.
    if (!shape || isOutdoorContext(shape) || shape.kind === "label") continue;
    const bounds = getShapeLocalBounds(shape, ppm);
    if (!bounds) continue;
    if (shape.kind === "polyline") {
      include(bounds.x / ppm, bounds.y / ppm);
      include(
        (bounds.x + bounds.width) / ppm,
        (bounds.y + bounds.height) / ppm
      );
      for (const p of getLeadIn(shape)?.samples ?? []) include(p.x, p.y);
      continue;
    }
    const angle = (shape.rotation * Math.PI) / 180,
      cos = Math.cos(angle),
      sin = Math.sin(angle);
    for (const x of [bounds.x, bounds.x + bounds.width]) {
      for (const y of [bounds.y, bounds.y + bounds.height]) {
        include(
          shape.x + (x * cos - y * sin) / ppm,
          shape.y + (x * sin + y * cos) / ppm
        );
      }
    }
  }
  if (
    ![minX, minY, maxX, maxY].every(Number.isFinite) ||
    (minX >= 0 && minY >= 0 && maxX <= field.width && maxY <= field.height)
  )
    return;
  return {
    offset: {
      x: (field.width - minX - maxX) / 2,
      y: (field.height - minY - maxY) / 2,
    },
    oversized:
      maxX - minX > field.width + 1e-8 || maxY - minY > field.height + 1e-8,
  };
}

// This is a change of coordinate system, so locked items move with their neighbours.
export function translateCourse(
  design: TrackDesign,
  offset: { x: number; y: number },
  direction: 1 | -1
) {
  const dx = offset.x * direction,
    dy = offset.y * direction;
  function move(point: { x: number; y: number }) {
    point.x += dx;
    point.y += dy;
  }
  for (const shape of Object.values(design.shapeById)) {
    if (shape.kind === "polyline") {
      shape.points.forEach(move);
      shape.leadIn?.points.forEach(move);
    } else move(shape);
  }
}
