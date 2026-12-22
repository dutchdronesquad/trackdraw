import { addPlantSceneShape } from "./flythrough/plant";
import type { PlantShape } from "@/lib/types";
import * as THREE from "three";
import type {
  GymShape,
  BarrierShape,
  ConeShape,
  DiveGateShape,
  GateShape,
  LadderShape,
  Shape,
  ShapeKind,
  StartFinishShape,
  TowerShape,
  TunnelShape,
} from "@/lib/types";
import { addGymSceneShape } from "./flythrough/gym-equipment";
import { addBarrierSceneShapes } from "./flythrough/barrier";
import { addGateSceneShapes } from "./flythrough/gate";
import { addTowerSceneShapes } from "./flythrough/tower";
import { addLadderSceneShapes } from "./flythrough/ladder";
import { addStartFinishSceneShapes } from "./flythrough/startfinish";
import { addDiveGateSceneShapes } from "./flythrough/divegate";
import { addFlagSceneShapes } from "./flythrough/flag";
import { addConeSceneShapes } from "./flythrough/cone";
import { addTunnelSceneShapes } from "./flythrough/tunnel";

type FlythroughRenderer = (
  shape: Shape,
  scene: THREE.Scene
) => Promise<void> | void;

const flythroughRenderers: Record<
  Exclude<ShapeKind, "flag">,
  FlythroughRenderer
> = {
  tree: (shape, scene) => addPlantSceneShape(shape as PlantShape, scene),
  hedge: (shape, scene) => addPlantSceneShape(shape as PlantShape, scene),
  gymbench: (shape, scene) => addGymSceneShape(shape as GymShape, scene),
  vaultingbox: (shape, scene) => addGymSceneShape(shape as GymShape, scene),
  barrier: (shape, scene) =>
    addBarrierSceneShapes(shape as BarrierShape, scene),
  gate: (shape, scene) => addGateSceneShapes(shape as GateShape, scene),
  tower: (shape, scene) => addTowerSceneShapes(shape as TowerShape, scene),
  ladder: (shape, scene) => addLadderSceneShapes(shape as LadderShape, scene),
  startfinish: (shape, scene) =>
    addStartFinishSceneShapes(shape as StartFinishShape, scene),
  divegate: (shape, scene) =>
    addDiveGateSceneShapes(shape as DiveGateShape, scene),
  cone: (shape, scene) => addConeSceneShapes(shape as ConeShape, scene),
  tunnel: (shape, scene) => addTunnelSceneShapes(shape as TunnelShape, scene),
  label: () => undefined,
  polyline: () => undefined,
};

export async function addFlythroughShapes(
  scene: THREE.Scene,
  shapes: Shape[],
  flags: Array<ReturnType<typeof addFlagSceneShapes>>
): Promise<void> {
  for (const shape of shapes) {
    if (shape.kind === "flag") {
      const flag = addFlagSceneShapes(shape);
      scene.add(flag.group);
      flags.push(flag);
      await flag.loadArtwork();
    } else {
      await flythroughRenderers[shape.kind](shape, scene);
    }
  }
}
