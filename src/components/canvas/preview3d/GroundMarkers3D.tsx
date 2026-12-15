import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GroundMarkerPreview } from "@/lib/track/ground-markers";
import {
  CONE_RING_COLOR,
  DEFAULT_CONE_COLOR,
  DEFAULT_CONE_RADIUS,
  getConeDimensions,
} from "./items/Cone3D";

const ignoreRaycast = () => {};

/**
 * Ground markers drawn as the catalog's standard cone, so the preview shows
 * what would be put down on site. Instanced: one draw call per part.
 */
export function GroundMarkers3D({
  markers,
}: {
  markers: GroundMarkerPreview["markers"];
}) {
  const body = useRef<THREE.InstancedMesh>(null);
  const ring = useRef<THREE.InstancedMesh>(null);
  const { h, baseRadius, topRadius } = getConeDimensions(DEFAULT_CONE_RADIUS);
  const ringGeometry = useMemo(() => {
    const geometry = new THREE.RingGeometry(
      topRadius * 0.28,
      topRadius * 0.86,
      24
    );
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, [topRadius]);
  useLayoutEffect(() => () => ringGeometry.dispose(), [ringGeometry]);

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    for (const [instance, y] of [
      [body.current, h / 2],
      [ring.current, h + 0.004],
    ] as const) {
      if (!instance) continue;
      markers.forEach((marker, index) => {
        instance.setMatrixAt(
          index,
          matrix.makeTranslation(marker.x, y, marker.y)
        );
      });
      instance.instanceMatrix.needsUpdate = true;
      instance.computeBoundingSphere();
    }
  }, [h, markers]);

  if (markers.length === 0) return null;
  return (
    <group>
      <instancedMesh
        ref={body}
        args={[undefined, undefined, markers.length]}
        raycast={ignoreRaycast}
        castShadow
      >
        <cylinderGeometry args={[topRadius, baseRadius, h, 24]} />
        <meshStandardMaterial
          color={DEFAULT_CONE_COLOR}
          emissive={DEFAULT_CONE_COLOR}
          emissiveIntensity={0.06}
        />
      </instancedMesh>
      <instancedMesh
        ref={ring}
        args={[ringGeometry, undefined, markers.length]}
        raycast={ignoreRaycast}
      >
        <meshBasicMaterial
          color={CONE_RING_COLOR}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}
