import { sizeTagMetrics } from "../renderers/shape2d/size-tag-metrics";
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

// Reserve the furthest possible label corner across the full rotation.
// The tag stays level as the selected frame or tunnel turns below it.
export function taggedRadius(
  footprintPx: number,
  ppm: number,
  scale: number,
  text: string
) {
  const { width, height, offset } = sizeTagMetrics(ppm, scale, text);
  return Math.hypot(
    (width * scale) / 2,
    footprintPx + (height + offset) * scale
  );
}

// The pointer hit area and a small gap must fit between object and grip.
// At overview scale, allow about one CSS pixel per degree of movement.
// Blend continuously into object-relative sizing as the selection grows.
export function ringRadiusPx(
  occupied: number,
  touch: boolean,
  pane: { width: number; height: number },
  focalPx?: number
) {
  const gripHalf = touch ? 26 : 20;
  const gap = gripHalf + 8;
  const lever = touch ? 48 : 32;
  const preferred = gap + Math.hypot(occupied, lever);
  const limit = Math.max(
    gripHalf + 8,
    Math.min(pane.width, pane.height) / 2 - gripHalf - 8
  );
  // A ground circle projects inside the silhouette of its bounding sphere.
  // Reserve space for the near side even at steep perspective.
  const projectedLimit = focalPx
    ? limit / Math.hypot(1, limit / focalPx)
    : limit;
  return Math.min(preferred, projectedLimit);
}
