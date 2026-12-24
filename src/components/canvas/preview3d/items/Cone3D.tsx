import { useMemo } from "react";
import type { ConeShape } from "@/lib/types";
import { ObstacleModel3D } from "./ObstacleModel3D";
import { createConeModel } from "@/lib/track/obstacle-models";

export const DEFAULT_CONE_RADIUS = 0.2;
export const DEFAULT_CONE_COLOR = "#f97316";
export const CONE_RING_COLOR = "#fed7aa";

/** Body and top-ring sizes for a cone of the given footprint radius. */
export function getConeDimensions(radius: number) {
  const h = Math.max(radius * 1.15, 0.11);
  const baseRadius = Math.max(radius * 1.18, 0.12);
  const topRadius = Math.max(baseRadius * 0.6, 0.075);
  return { h, baseRadius, topRadius };
}

export function Cone3D({
  selected = false,
  shape,
}: {
  selected?: boolean;
  shape: ConeShape;
}) {
  const { color = DEFAULT_CONE_COLOR, radius = DEFAULT_CONE_RADIUS } = shape;
  const model = useMemo(
    () => createConeModel({ radius, color }),
    [radius, color]
  );

  return (
    <group position={[shape.x, 0, shape.y]}>
      <ObstacleModel3D model={model} selected={selected} />
    </group>
  );
}
