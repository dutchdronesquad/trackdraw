import type { RefObject } from "react";
import {
  usePreviewTransition,
  type CameraTransition,
} from "./usePreviewTransition";
import { usePlanningGrid, usePresentationStore } from "@/store/presentation";
import type { ThreeEvent } from "@react-three/fiber";
import { GradientSky, TrackSurface3D } from "./shared-scene";
import { Scenery } from "./scenery";
import type { Scene3DTheme } from "./theme";
import type { OutdoorQuality } from "@/lib/track/outdoor-presentation";

export function PreviewEnvironment({
  cameraTransitionRef,
  field,
  theme: t,
  sceneryQuality,
  onGroundClick,
}: {
  cameraTransitionRef: RefObject<CameraTransition | null>;
  field: {
    width: number;
    height: number;
    gridStep: number;
    ceilingHeight?: number;
  };
  theme: Scene3DTheme;
  sceneryQuality: OutdoorQuality | null;
  onGroundClick?: (event: ThreeEvent<MouseEvent>) => void;
}) {
  const mode = usePresentationStore((state) => state.mode);
  usePreviewTransition(sceneryQuality ? mode : "design", cameraTransitionRef);
  const showGrid = usePlanningGrid();
  const { width, height } = field;
  const cx = width / 2;
  const cz = height / 2;
  const longest = Math.max(width, height);
  const designScene = (
    <>
      <color attach="background" args={[t.skyHorizon]} />
      <fog attach="fog" args={[t.fog, 80, 260]} />
      <GradientSky topColor={t.skyTop} horizonColor={t.skyHorizon} />
      <hemisphereLight
        color={t.hemisphereSky}
        groundColor={t.hemisphereGround}
        intensity={t.hemisphereIntensity}
      />
      <ambientLight intensity={t.ambientIntensity} />
      <directionalLight
        position={[cx + 12, 28, cz + 8]}
        color={t.dirColor}
        intensity={t.dirIntensity}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0005}
        shadow-camera-left={-longest * 0.7}
        shadow-camera-right={longest * 0.7}
        shadow-camera-top={longest * 0.7}
        shadow-camera-bottom={-longest * 0.7}
        shadow-camera-near={1}
        shadow-camera-far={longest * 2 + 60}
      />
      <pointLight
        position={[cx - 10, 8, cz - 5]}
        intensity={0.18}
        color="#2dd4bf"
      />
      <pointLight
        position={[cx + 15, 6, cz + 12]}
        intensity={0.15}
        color="#60a5fa"
      />

      <TrackSurface3D field={field} theme={t} onGroundClick={onGroundClick} />
    </>
  );
  return sceneryQuality ? (
    <Scenery
      hall={mode === "hall"}
      ceilingHeight={field.ceilingHeight}
      width={width}
      height={height}
      gridStep={field.gridStep}
      showGrid={showGrid}
      quality={sceneryQuality}
      onGroundClick={onGroundClick}
      fallback={designScene}
    />
  ) : (
    designScene
  );
}
