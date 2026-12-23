import { getFlag2DShape, getLadder2DShape } from "@/lib/track/shape2d";
import type { Shape } from "@/lib/types";
import { getShapeLocalBounds } from "../renderers/shape-bounds";

// Measure once in local coordinates. A rotated world-aligned box would
// make the ring pulse during the drag. Include the 2D selection outline.
export function selectionRadius(shape: Shape, ppm: number) {
  if (shape.kind === "flag") {
    const { bannerLength, selectionRadius } = getFlag2DShape(shape, ppm);
    return Math.max(bannerLength, selectionRadius);
  }
  if (shape.kind === "ladder") {
    const ladder = getLadder2DShape(shape, ppm);
    const min =
      shape.thick === undefined || ladder.variant === "panel-frame" ? 7 : 1;
    return Math.hypot(
      ladder.width / 2 + ppm * 0.15,
      Math.max(min, ladder.depth) / 2 + ppm * 0.15
    );
  }
  const b = getShapeLocalBounds(shape, ppm);
  if (!b) return 0;
  if (shape.kind === "label") {
    // The label group starts half a line below the pivot.
    return Math.hypot(b.width / 2 + 6, 1.5 * (shape.fontSize ?? 18) + 6);
  }
  const pad =
    shape.kind === "gymbench" || shape.kind === "vaultingbox" ? 4 : ppm * 0.15;
  const halfHeight =
    shape.kind === "gate" || shape.kind === "tower"
      ? Math.max(7, b.height) / 2
      : Math.max(Math.abs(b.y), Math.abs(b.y + b.height));
  return Math.hypot(
    Math.max(Math.abs(b.x), Math.abs(b.x + b.width)) + pad,
    halfHeight + pad
  );
}

// Add clearance in track coordinates before applying zoom or perspective.
export const RING_MARGIN_METRES = 1;

export function selectionRingRadius(shape: Shape, ppm: number) {
  return selectionRadius(shape, ppm) + RING_MARGIN_METRES * ppm;
}

// Shift only the hit box outward when it would cover the item centre.
export function gripHitBox(dx: number, dy: number, touch: boolean) {
  const half = touch ? 26 : 20;
  const extent = Math.max(Math.abs(dx), Math.abs(dy));
  const clearance = Math.min(8, extent / 2);
  const shift = extent ? Math.max(1, (half + clearance) / extent) : 1;
  return { x: dx * shift, y: dy * shift, half };
}
