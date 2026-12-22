import type * as THREE from "three";
import { createUprightFrameModel } from "@/lib/track/obstacle-models";
import type { TowerShape } from "@/lib/types";
import { getGateLadderYawRadians } from "./shared";

export function addTowerSceneShapes(
  shape: TowerShape,
  scene: THREE.Scene
): void {
  const { group } = createUprightFrameModel({
    width: shape.width ?? 2,
    openingHeight: shape.height ?? 2,
    levels: Math.max(1, Math.min(4, Math.round(shape.levels ?? 1))),
    elevation: shape.elevation,
    thick: shape.thick,
    color: shape.color ?? "#38bdf8",
  });
  group.position.set(shape.x, 0, shape.y);
  group.rotation.y = getGateLadderYawRadians(shape.rotation);
  scene.add(group);
}
