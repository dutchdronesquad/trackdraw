import { useMemo, useEffect, type Ref } from "react";
import type { Group } from "three";
import { createGymGeometry } from "@/lib/track/gym-geometry";
import type { GymShape } from "@/lib/types";

export function GymEquipment3D({
  shape,
  selected,
  outerRef,
}: {
  shape: GymShape;
  selected: boolean;
  outerRef?: Ref<Group>;
}) {
  const { kind, color, x, y, rotation, length, height, depth } = shape;
  const geometry = useMemo(
    () => createGymGeometry({ kind, color }),
    [kind, color]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group
      ref={outerRef}
      position={[x, 0, y]}
      rotation={[0, (-rotation * Math.PI) / 180, 0]}
    >
      <mesh scale={[length, height, depth]} castShadow receiveShadow>
        <primitive object={geometry} attach="geometry" />
        <meshStandardMaterial
          vertexColors
          roughness={0.73}
          emissive={selected ? "#1e40af" : "#000000"}
          emissiveIntensity={0.4}
        />
      </mesh>
    </group>
  );
}
