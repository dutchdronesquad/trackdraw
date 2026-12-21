import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement } from "@/lib/track/units";
import { SceneLabel } from "./SceneLabel";

export const CeilingOutline = memo(function CeilingOutline({
  width,
  depth,
  height,
  dark,
}: {
  dark: boolean;
  width: number;
  depth: number;
  height: number;
}) {
  const { unitSystem } = useMeasurementUnitSystem();
  const outline = useMemo(() => {
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(width, 0, 0),
      new THREE.Vector3(width, 0, depth),
      new THREE.Vector3(0, 0, depth),
      new THREE.Vector3(0, 0, 0),
    ]);
    const material = new THREE.LineDashedMaterial({
      color: dark ? 0xb7c9e0 : 0x475569,
      dashSize: 0.55,
      gapSize: 0.38,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const line = new THREE.Line(geometry, material);
    line.computeLineDistances();
    line.raycast = () => {};
    return line;
  }, [width, depth, dark]);
  useEffect(
    () => () => {
      outline.geometry.dispose();
      outline.material.dispose();
    },
    [outline]
  );
  return (
    <group position={[0, height, 0]}>
      <primitive object={outline} />
      <SceneLabel
        label={formatMeasurement(height, unitSystem, { precision: 2 })}
        position={[width / 2, 0, 0]}
        width={300}
      />
    </group>
  );
});
