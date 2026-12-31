import type { TrackDesign } from "@/lib/types";

const MARGIN_METRES = 3;
const MIN_SIZE_METRES = 20;

/** Area of the field that holds the course. An empty design uses the whole field. */
export function getCourseBounds(design: TrackDesign) {
  const { width, height } = design.field;
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const id of design.shapeOrder) {
    const shape = design.shapeById[id];
    if (!shape) continue;
    for (const point of shape.kind === "polyline" ? shape.points : [shape]) {
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    }
  }
  if (left > right) return { x: 0, y: 0, width, height };
  // A single obstacle should not fill the screen.
  const grow = (from: number, to: number) => {
    const size = Math.max(MIN_SIZE_METRES, to - from + 2 * MARGIN_METRES);
    return { start: (from + to - size) / 2, size };
  };
  const x = grow(left, right),
    y = grow(top, bottom);
  return { x: x.start, y: y.start, width: x.size, height: y.size };
}
