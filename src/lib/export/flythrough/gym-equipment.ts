import * as THREE from "three";
import { createGymGeometry } from "@/lib/track/gym-geometry";
import type { GymShape } from "@/lib/types";
export function addGymSceneShape(shape: GymShape, scene: THREE.Scene) {
  const mesh = new THREE.Mesh(
    createGymGeometry(shape),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 })
  );
  mesh.position.set(shape.x, 0, shape.y);
  mesh.scale.set(shape.length, shape.height, shape.depth);
  mesh.rotation.y = (-shape.rotation * Math.PI) / 180;
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
}
