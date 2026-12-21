import { RaceLineElevation } from "./RaceLineElevation";
import { colorRaceLineTube } from "@/lib/track/race-line-color-3d";
import { SCENE_3D_THEME } from "@/components/canvas/preview3d/theme";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Scene3DTheme } from "@/components/canvas/preview3d/theme";
import { getPolylineCurve3Derived } from "@/lib/track/polyline-derived-3d";
import {
  DEFAULT_POLYLINE_STROKE_WIDTH,
  POLYLINE_3D_HEIGHT_OFFSET,
} from "@/lib/track/constants";
import type { PolylineShape } from "@/lib/types";

export function getPolylineTubeRadius(shape: PolylineShape) {
  return Math.max(
    0.02,
    (shape.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH) / 2
  );
}

const TUBE_RADIAL_SEGMENTS = 10;

export function RaceLine3D({
  shape,
  theme,
  selected = false,
}: {
  shape: PolylineShape;
  theme: Scene3DTheme;
  selected?: boolean;
}) {
  const tubeRadius = getPolylineTubeRadius(shape);
  const curveData = useMemo(
    () =>
      getPolylineCurve3Derived(shape, {
        heightOffset: POLYLINE_3D_HEIGHT_OFFSET,
        samplesPerSegment: 18,
        density: 12,
      }),
    [shape]
  );
  const geometry = useMemo(() => {
    if (!curveData) return null;
    const tubeGeo = new THREE.TubeGeometry(
      curveData.curve,
      curveData.segmentCount,
      tubeRadius,
      TUBE_RADIAL_SEGMENTS,
      shape.closed ?? false
    );

    colorRaceLineTube(tubeGeo, shape, POLYLINE_3D_HEIGHT_OFFSET);
    return tubeGeo;
  }, [shape, tubeRadius, curveData]);
  useEffect(() => {
    return () => {
      geometry?.dispose();
    };
  }, [geometry]);

  if (!geometry) return null;
  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      {selected && (
        <mesh geometry={geometry} raycast={() => null} renderOrder={2}>
          <meshBasicMaterial
            vertexColors
            toneMapped={false}
            transparent
            opacity={0.15}
            depthFunc={THREE.GreaterDepth}
            depthWrite={false}
          />
        </mesh>
      )}
      <RaceLineElevation
        shape={shape}
        tube={geometry}
        dark={theme.bg === SCENE_3D_THEME.dark.bg}
      />
    </group>
  );
}
