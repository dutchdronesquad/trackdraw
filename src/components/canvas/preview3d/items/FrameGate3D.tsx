import { useEffect, useMemo, type Ref } from "react";
import type * as THREE from "three";
import { createFrameGateGeometry } from "@/lib/track/frame-gate-geometry";
import type { GateShape } from "@/lib/types";

export function FrameGate3D({
  shape,
  selected = false,
  outerRef,
  color,
}: {
  shape: GateShape;
  selected?: boolean;
  outerRef?: Ref<THREE.Group>;
  color: string;
}) {
  const { frameProfile, width, height, thick, elevation } = shape;
  const geometry = useMemo(
    () =>
      createFrameGateGeometry({
        kind: "gate",
        id: "geometry",
        x: 0,
        y: 0,
        rotation: 0,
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
    <group
      ref={outerRef}
      position={[shape.x, 0, shape.y]}
      rotation={[0, (-(shape.rotation + 180) * Math.PI) / 180, 0]}
    >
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
