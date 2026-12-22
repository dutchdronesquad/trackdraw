import type * as THREE from "three";
import { createConeModel } from "@/lib/track/obstacle-models";
import type { ConeShape } from "@/lib/types";

export function addConeSceneShapes(shape: ConeShape, scene: THREE.Scene): void {
  const { group } = createConeModel({
    radius: shape.radius ?? 0.2,
    color: shape.color ?? "#f97316",
  });
  group.position.set(shape.x, 0, shape.y);
  scene.add(group);
}
