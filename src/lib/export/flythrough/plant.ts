import * as THREE from "three";
import { plantGeometry } from "@/lib/track/plant-geometry";
import { plantDefaults } from "@/lib/track/plants";
import type { PlantShape } from "@/lib/types";
export function addPlantSceneShape(shape: PlantShape, scene: THREE.Scene) {
  const mesh = new THREE.Mesh(
    plantGeometry(shape.kind).clone(),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      color: shape.color ?? plantDefaults[shape.kind].color,
    })
  );
  mesh.scale.set(shape.length, shape.height, shape.depth);
  mesh.position.set(shape.x, 0, shape.y);
  mesh.rotation.y = (-shape.rotation * Math.PI) / 180;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
