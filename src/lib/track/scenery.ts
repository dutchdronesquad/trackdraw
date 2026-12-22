import { createOutdoorPlanningGrid } from "./outdoor-planning-grid";
import * as THREE from "three";
import type { FieldSpec } from "@/lib/types";
import {
  createOutdoorPresentation,
  type OutdoorQuality,
} from "./outdoor-presentation";
import { alkmaarFloor } from "./alkmaar-shell";
import { createSportsHall } from "./sports-hall";

export type SceneryOptions = {
  quality: OutdoorQuality | null;
  hall: false | "hall" | "alkmaar";
  showGrid: boolean;
  safetyNets?: boolean;
};
export function attachScenery(
  scene: THREE.Scene,
  field: Pick<FieldSpec, "width" | "height" | "ceilingHeight"> & {
    gridStep?: number;
  },
  quality: OutdoorQuality,
  hall: SceneryOptions["hall"],
  showGrid = false,
  safetyNets = true
) {
  const indoor = hall ? createSportsHall(field, quality, hall) : null;
  const environment = indoor ?? createOutdoorPresentation(field, quality);
  let grid: ReturnType<typeof createOutdoorPlanningGrid> | undefined;
  let bankGrid: THREE.Mesh | undefined;
  function removeGrid() {
    if (!grid) return;
    bankGrid?.removeFromParent();
    bankGrid = undefined;
    grid.removeFromParent();
    grid.geometry.dispose();
    grid.material.dispose();
    grid = undefined;
  }
  let gridStep: number;
  function setGridProgress(progress: number, step = 1) {
    // In the hall the first half clears the court, the second reveals the grid.
    indoor?.setCourtMarkings(1 - THREE.MathUtils.smoothstep(progress, 0, 0.5));
    if (progress === 0 || step !== gridStep) removeGrid();
    if (progress === 0) return;
    if (!grid) {
      gridStep = step;
      grid = createOutdoorPlanningGrid(
        field.width,
        field.height,
        step,
        indoor?.bank ? alkmaarFloor() : undefined
      );
      if (indoor?.bank)
        grid.scale.set(indoor.group.scale.x, indoor.group.scale.z, 1);
      scene.add(grid);
      if (indoor?.bank) {
        // Reuse the same world-space grid on the bank, including its fade uniforms.
        bankGrid = new THREE.Mesh(indoor.bank.geometry, grid.material);
        bankGrid.renderOrder = grid.renderOrder;
        indoor.bank.add(bankGrid);
      }
    }
    grid.material.uniforms.opacity.value = THREE.MathUtils.smoothstep(
      progress,
      indoor ? 0.5 : 0,
      1
    );
  }
  const setNetProgress = indoor?.setNetProgress;
  setNetProgress?.(safetyNets ? 1 : 0);
  setGridProgress(showGrid ? 1 : 0, field.gridStep);
  const previousFog = scene.fog;
  const before = scene.onBeforeRender;
  const background = scene.background;
  if (indoor) {
    scene.background = indoor.fog.color;
    // After orbit/FPV updates and PNG camera fitting, before Three culls the scene.
    scene.onBeforeRender = function (...args) {
      before.apply(this, args);
      // The floor mirror renders from below the court. Keep the real camera cutaway.
      if (args[2].position.y >= 0) indoor.updateCamera(args[2].position);
    };
  }
  scene.fog = environment.fog;
  scene.add(environment.group);
  return {
    fog: environment.fog,
    setGridProgress,
    setNetProgress,
    dispose() {
      if (scene.fog === environment.fog) scene.fog = previousFog;
      if (indoor) {
        scene.onBeforeRender = before;
        scene.background = background;
      }
      removeGrid();
      environment.dispose();
    },
  };
}
