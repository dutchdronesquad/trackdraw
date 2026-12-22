import type { Ref } from "react";
import type { Group } from "three";
import type { PlantShape } from "@/lib/types";
import { plantGeometry } from "@/lib/track/plant-geometry";
import { plantDefaults } from "@/lib/track/plants";
export function Plant3D({
  shape,
  selected,
  outerRef,
}: {
  shape: PlantShape;
  selected: boolean;
  outerRef?: Ref<Group>;
}) {
  return (
    <group
      ref={outerRef}
      position={[shape.x, 0, shape.y]}
      rotation={[0, (-shape.rotation * Math.PI) / 180, 0]}
    >
      <mesh scale={[shape.length, shape.height, shape.depth]} receiveShadow>
        <primitive object={plantGeometry(shape.kind)} attach="geometry" />
        <meshStandardMaterial
          color={shape.color ?? plantDefaults[shape.kind].color}
          vertexColors
          roughness={0.95}
          emissive={selected ? "#1e40af" : "#000000"}
          emissiveIntensity={0.5}
        />
      </mesh>
    </group>
  );
}
