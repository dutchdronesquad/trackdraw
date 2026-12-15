import { useEffect, useMemo, type Ref } from "react";
import type * as THREE from "three";
import { TUNNEL_DEFAULT_COLOR } from "@/lib/track/shape2d";
import { createTunnelGeometry } from "@/lib/track/tunnel-geometry";
import type { TunnelShape } from "@/lib/types";

/** Straight tunnel on the floor, open at both ends. */
export function Tunnel3D({
  outerRef,
  selected = false,
  shape,
}: {
  outerRef?: Ref<THREE.Group>;
  selected?: boolean;
  shape: TunnelShape;
}) {
  const { profile, width, height, length, thick } = shape;
  const geometry = useMemo(
    () => createTunnelGeometry({ profile, width, height, length, thick }),
    [profile, width, height, length, thick]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const color = shape.color ?? TUNNEL_DEFAULT_COLOR;

  return (
    <group
      ref={outerRef}
      position={[shape.x, 0, shape.y]}
      rotation={[0, (-(shape.rotation + 180) * Math.PI) / 180, 0]}
    >
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.8}
          metalness={0}
          emissive={selected ? "#60a5fa" : color}
          emissiveIntensity={selected ? 0.3 : 0.04}
        />
      </mesh>
    </group>
  );
}
