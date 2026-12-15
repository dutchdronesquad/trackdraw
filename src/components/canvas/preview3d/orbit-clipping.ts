import * as THREE from "three";

const fogRanges = new WeakMap<THREE.Fog, { near: number; far: number }>();

export function updateOrbitClipping(
  camera: THREE.PerspectiveCamera,
  fog: THREE.Fog | THREE.FogExp2 | null,
  courseDepth: number
) {
  // Keep visible course geometry clear at overview distances, even for
  // imported layouts that extend well beyond the field.
  if (fog instanceof THREE.Fog) {
    // Retain each environment's horizon fade, moving it behind the course
    // when portrait framing or zooming out puts the camera further away.
    let range = fogRanges.get(fog);
    if (!range) {
      range = { near: fog.near, far: fog.far };
      fogRanges.set(fog, range);
    }
    fog.near = Math.max(range.near, courseDepth + 4);
    fog.far = fog.near + (range.far - range.near);
  }
  // The horizon must fade completely before the far plane cuts the terrain.
  const far = Math.max(
    500,
    courseDepth + 100,
    fog instanceof THREE.Fog ? fog.far + 1 : 0
  );
  if (camera.far !== far || camera.near !== 0.05) {
    camera.near = 0.05;
    camera.far = far;
    camera.updateProjectionMatrix();
  }
}
