import { createOutdoorPlanningGrid } from "@/lib/track/outdoor-planning-grid";
import { Component, useLayoutEffect, type ReactNode } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import {
  outdoorGroundExtent,
  type OutdoorQuality,
} from "@/lib/track/outdoor-presentation";

import { attachScenery } from "@/lib/track/scenery";
type Props = {
  hall?: boolean;
  ceilingHeight?: number;
  width: number;
  height: number;
  quality: OutdoorQuality;
  gridStep?: number;
  showGrid?: boolean;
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
  onGroundClick,
}: Props) {
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const host = useThree((state) => state.gl);
  // Only allocate after commit. Strict Mode and aborted renders must not retain resources.
  useLayoutEffect(() => {
    const scenery = attachScenery(
      scene,
      { width, height, ceilingHeight },
      quality,
      hall
    );
    invalidate();
    return () => {
      scenery.dispose();
      Object.assign(host.shadowMap, { needsUpdate: true });
      invalidate();
    };
  }, [hall, ceilingHeight, width, height, quality, scene, invalidate, host]);

  // Keep the landscape, shadow map and grass texture alive across grid changes.
  useLayoutEffect(() => {
    if (hall || !showGrid) return;
    const grid = createOutdoorPlanningGrid(width, height, gridStep);
    scene.add(grid);
    invalidate();
    return () => {
      grid.removeFromParent();
      grid.geometry.dispose();
      grid.material.dispose();
      invalidate();
    };
  }, [hall, width, height, gridStep, showGrid, scene, invalidate]);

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
