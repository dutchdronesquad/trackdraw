import * as THREE from "three";
import type { ConeShape } from "@/lib/types";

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
  const color = shape.color ?? DEFAULT_CONE_COLOR;
  const { h, baseRadius, topRadius } = getConeDimensions(
    shape.radius ?? DEFAULT_CONE_RADIUS
  );

  return (
    <group position={[shape.x, 0, shape.y]}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[topRadius, baseRadius, h, 24]} />
        <meshStandardMaterial
          color={color}
          emissive={selected ? "#60a5fa" : color}
          emissiveIntensity={selected ? 0.45 : 0.06}
        />
      </mesh>
      <mesh position={[0, h + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[topRadius * 0.28, topRadius * 0.86, 24]} />
        <meshBasicMaterial
          color={selected ? "#fdba74" : CONE_RING_COLOR}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
