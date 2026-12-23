import * as THREE from "three";
import type { CameraFrame } from "@/lib/track/camera-framing";

export type CameraPose = ReturnType<typeof cameraPose>;

export function cameraPose(camera: THREE.Camera) {
  return {
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    up: camera.up.clone(),
    fov: camera instanceof THREE.PerspectiveCamera ? camera.fov : 0,
  };
}

export function setFov(camera: THREE.Camera, fov: number) {
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

export function restorePose(camera: THREE.Camera, pose: CameraPose) {
  camera.position.copy(pose.position);
  camera.quaternion.copy(pose.quaternion);
  camera.up.copy(pose.up);
  setFov(camera, pose.fov);
}

/** Seconds that the picture takes to fly from one camera to another. */
export const CAMERA_BLEND_SECONDS = 0.75;

/** Pull a freshly placed camera back towards the pose it is leaving. */
export function blendFrom(
  camera: THREE.Camera,
  from: CameraPose,
  fraction: number,
  keepPosition = false
) {
  const t = THREE.MathUtils.smootherstep(fraction, 0, 1);
  if (!keepPosition)
    camera.position.lerpVectors(from.position, camera.position.clone(), t);
  camera.quaternion.slerpQuaternions(
    from.quaternion,
    camera.quaternion.clone(),
    t
  );
  if (camera instanceof THREE.PerspectiveCamera)
    setFov(camera, THREE.MathUtils.lerp(from.fov, camera.fov, t));
}

/** An orbit that starts exactly where another camera stands. */
export function orbitFrameFrom(pose: CameraPose): CameraFrame {
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(pose.quaternion);
  // Turn around the ground in the middle of the picture, or a point at a
  // comfortable distance when the camera looks along or above the horizon.
  const reach =
    forward.y < -0.05 ? Math.min(30, pose.position.y / -forward.y) : 14;
  const target = pose.position
    .clone()
    .addScaledVector(forward, Math.max(2, reach));
  target.y = Math.max(0.2, target.y);
  return { position: pose.position.clone(), target };
}

export const prefersReducedMotion = () =>
  typeof window === "undefined" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
