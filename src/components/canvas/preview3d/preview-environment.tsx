import { useState, useEffect, useMemo } from "react";
import { findLocation, type LocationDefinition } from "@/lib/track/locations";
import { useEnvironmentTransition } from "./useEnvironmentTransition";
import {
  isIndoor,
  useEnvironmentMode,
  usePlanningGrid,
  usePresentationStore,
} from "@/store/presentation";
import type { ThreeEvent } from "@react-three/fiber";
import { GradientSky, TrackSurface3D } from "./shared-scene";
import { Scenery } from "./scenery";
import type { Scene3DTheme } from "./theme";
import type { OutdoorQuality } from "@/lib/track/outdoor-presentation";

export function PreviewEnvironment({
  field,
  flyMode,
  raceView,
  cameraMoving,
  theme: t,
  sceneryQuality,
  onGroundClick,
}: {
  flyMode?: boolean;
  raceView?: string;
  cameraMoving?: boolean;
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
  const mode = useEnvironmentMode();
  useEnvironmentTransition(
    sceneryQuality ? mode : "design",
    raceView,
    cameraMoving
  );
  const safetyNets = usePresentationStore((state) => state.safetyNets);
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
  const nets = findLocation(mode)?.nets;
  return sceneryQuality ? (
    <>
      {nets && !flyMode && (
        <group position={[cx, 0, cz]}>
          <NetOutline nets={nets} />
        </group>
      )}
      <Scenery
        hall={isIndoor(mode) ? mode : false}
        ceilingHeight={field.ceilingHeight}
        width={width}
        height={height}
        gridStep={field.gridStep}
        safetyNets={safetyNets}
        showGrid={showGrid}
        quality={sceneryQuality}
        onGroundClick={onGroundClick}
        fallback={designScene}
      />
    </>
  ) : (
    designScene
  );
}

// The roof and its netting disappear above the arena. Briefly trace the same panels.
function NetOutline({
  nets,
}: {
  nets: NonNullable<LocationDefinition["nets"]>;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = usePresentationStore.subscribe((next, previous) => {
      if (next.safetyNets === previous.safetyNets) return;
      clearTimeout(timer);
      setVisible(next.safetyNets);
      if (next.safetyNets) timer = setTimeout(() => setVisible(false), 2000);
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);
  const points = useMemo(
    () =>
      new Float32Array(
        nets.panels.flatMap(([[x, z], [a, b]]) => [
          x,
          0,
          z,
          a,
          0,
          b,
          x,
          nets.height,
          z,
          a,
          nets.height,
          b,
          x,
          0,
          z,
          x,
          nets.height,
          z,
          a,
          0,
          b,
          a,
          nets.height,
          b,
        ])
      ),
    [nets]
  );
  return visible ? (
    <lineSegments renderOrder={1000}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        color="#7cfff1"
        toneMapped={false}
      />
    </lineSegments>
  ) : null;
}
