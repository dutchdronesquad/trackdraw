import type { BarrierShape } from "@/lib/types";
export const SITE_FENCE_ID = "trackdraw-site-fence";
export const SITE_FENCE_DEPTH = 0.15;
export function isSiteFence(shape: BarrierShape) {
  const catalog = shape.meta?.catalog;
  return (
    shape.variant === "fence" &&
    typeof catalog === "object" &&
    catalog !== null &&
    "elementId" in catalog &&
    catalog.elementId === SITE_FENCE_ID
  );
}
