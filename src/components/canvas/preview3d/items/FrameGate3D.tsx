import { useEffect, useMemo, type Ref } from "react";
import type * as THREE from "three";
import type { GateShape } from "@/lib/types";
import { createFrameGateGeometry } from "@/lib/track/frame-gate-geometry";

/** Closed Tiny Whoop frame standing on the floor. */
export function FrameGate3D({
  color,
  outerRef,
  rot,
  selected = false,
  shape,
}: {
  color: string;
  outerRef?: Ref<THREE.Group>;
  rot: [number, number, number];
  selected?: boolean;
  shape: GateShape;
}) {
  const { frameProfile, width, height, thick, elevation } = shape;
  const geometry = useMemo(
    () =>
      createFrameGateGeometry({
        frameProfile,
        width,
        height,
        thick,
        elevation,
      }),
    [frameProfile, width, height, thick, elevation]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group ref={outerRef} position={[shape.x, 0, shape.y]} rotation={rot}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.75}
          metalness={0}
          emissive={selected ? "#60a5fa" : color}
          emissiveIntensity={selected ? 0.3 : 0.04}
        />
      </mesh>
    </group>
  );
}
