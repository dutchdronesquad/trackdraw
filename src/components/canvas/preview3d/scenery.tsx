import { Component, useRef, useLayoutEffect, type ReactNode } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  outdoorGroundExtent,
  type OutdoorQuality,
} from "@/lib/track/outdoor-presentation";

import { attachScenery, type SceneryOptions } from "@/lib/track/scenery";
type Props = {
  hall?: SceneryOptions["hall"];
  ceilingHeight?: number;
  width: number;
  height: number;
  quality: OutdoorQuality;
  gridStep?: number;
  showGrid?: boolean;
  safetyNets?: boolean;
  onGroundClick?: (event: ThreeEvent<MouseEvent>) => void;
};

function Surroundings({
  hall = false,
  ceilingHeight,
  width,
  height,
  quality,
  gridStep = 1,
  showGrid = false,
  safetyNets = true,
  onGroundClick,
}: Props) {
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const host = useThree((state) => state.gl);
  const current = useRef<ReturnType<typeof attachScenery> | null>(null);
  const progress = useRef<number | null>(null);
  const nets = useRef<number | null>(null);
  const netTarget = safetyNets ? 1 : 0;
  const target = showGrid ? 1 : 0;
  // Only allocate after commit. Strict Mode and aborted renders must not retain resources.
  useLayoutEffect(() => {
    const scenery = attachScenery(
      scene,
      { width, height, ceilingHeight },
      quality,
      hall
    );
    current.current = scenery;
    progress.current = null;
    nets.current = null;
    invalidate();
    return () => {
      current.current = null;
      scenery.dispose();
      Object.assign(host.shadowMap, { needsUpdate: true });
      invalidate();
    };
  }, [hall, ceilingHeight, width, height, quality, scene, invalidate, host]);

  useLayoutEffect(() => {
    if (!current.current?.setNetProgress) return;
    if (
      nets.current === null ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      nets.current = netTarget;
      current.current.setNetProgress(netTarget);
    }
    invalidate();
  }, [
    hall,
    ceilingHeight,
    width,
    height,
    quality,
    scene,
    host,
    invalidate,
    netTarget,
  ]);

  // Toggle the grid without rebuilding scenery or its GPU resources.
  useLayoutEffect(() => {
    if (
      progress.current === null ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      progress.current = target;
    }
    current.current?.setGridProgress(progress.current, gridStep);
    invalidate();
  }, [
    hall,
    ceilingHeight,
    width,
    height,
    quality,
    scene,
    host,
    invalidate,
    target,
    gridStep,
  ]);

  useFrame((_, delta) => {
    if (nets.current !== null && nets.current !== netTarget) {
      const step = Math.min(delta, 0.06) / 0.25;
      nets.current = netTarget
        ? Math.min(1, nets.current + step)
        : Math.max(0, nets.current - step);
      current.current?.setNetProgress?.(nets.current);
      invalidate();
    }
    const value = progress.current;
    if (value === null || value === target) return;
    // Reverse from the current opacity even when the switch is toggled rapidly.
    const step = Math.min(delta, 0.06) / (hall ? 0.32 : 0.22);
    progress.current = target
      ? Math.min(1, value + step)
      : Math.max(0, value - step);
    current.current?.setGridProgress(progress.current, gridStep);
    invalidate();
  });

  const extent = outdoorGroundExtent(width, height);
  return onGroundClick ? (
    <mesh
      position={[width / 2, -0.019, height / 2]}
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={onGroundClick}
    >
      <planeGeometry args={[extent, extent]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  ) : null;
}

class FallbackBoundary extends Component<
  {
    children: ReactNode;
    fallback: ReactNode;
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function Scenery({
  fallback,
  ...props
}: Props & { fallback: ReactNode }) {
  return (
    <FallbackBoundary
      key={`${props.hall}:${props.quality}:${props.width}:${props.height}`}
      fallback={fallback}
    >
      <Surroundings {...props} />
    </FallbackBoundary>
  );
}
