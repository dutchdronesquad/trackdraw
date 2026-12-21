import { createOutdoorPlanningGrid } from "./outdoor-planning-grid";
import type * as THREE from "three";
import type { FieldSpec } from "@/lib/types";
import {
  createOutdoorPresentation,
  type OutdoorQuality,
} from "./outdoor-presentation";
import { createSportsHall } from "./sports-hall";

export type SceneryOptions = {
  quality: OutdoorQuality | null;
  hall: boolean;
  showGrid: boolean;
};
export function attachScenery(
  scene: THREE.Scene,
  field: Pick<FieldSpec, "width" | "height" | "ceilingHeight"> & {
    gridStep?: number;
  },
  quality: OutdoorQuality,
  hall: boolean,
  showGrid = false
) {
  const indoor = hall ? createSportsHall(field, quality) : null;
  const environment = indoor ?? createOutdoorPresentation(field, quality);
  let grid: ReturnType<typeof createOutdoorPlanningGrid> | undefined;
  function removeGrid() {
    if (!grid) return;
    grid.removeFromParent();
    grid.geometry.dispose();
    grid.material.dispose();
    grid = undefined;
  }
  function setGrid(visible: boolean, step = 1) {
    removeGrid();
    indoor?.setCourtMarkings(!visible);
    if (visible) {
      grid = createOutdoorPlanningGrid(field.width, field.height, step);
      scene.add(grid);
    }
  }
  setGrid(showGrid, field.gridStep);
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
    setGrid,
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
