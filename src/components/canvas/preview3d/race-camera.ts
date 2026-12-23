import * as THREE from "three";
import type { Race } from "@/lib/track/race-simulation";

export type RaceView = "follow" | "director" | "orbit";

// All cuts and camera positions depend only on lap progress. Export, pause and
// replay must not depend on the previous frame or on device frame rate.
export function planRaceShots(race: Race) {
  const bounds = new THREE.Box3();
  for (let i = 0; i <= 128; i++)
    bounds.expandByPoint(race.point((race.length * i) / 128));
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = Math.max(2, bounds.getSize(new THREE.Vector3()).length() / 2);
  // Keep the side shot on one side of the pack even as the route turns.
  const passage = race.point(race.length * 0.55);
  const side = race
    .point(race.length * 0.68)
    .sub(race.point(race.length * 0.43))
    .cross(new THREE.Vector3(0, 1, 0))
    .normalize();
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  if (side.dot(passage.sub(center)) < 0) side.negate();
  side.multiplyScalar(THREE.MathUtils.clamp(radius * 0.26, 2, 7));
  return { center, radius, side };
}

export function frameRace(
  camera: THREE.Camera,
  race: Race,
  seconds: number,
  count: number,
  shots: ReturnType<typeof planRaceShots> | null
) {
  const distance = race.distanceAt(seconds, 0) ?? race.length;
  const progress = race.closed
    ? (distance / race.length) % 1
    : distance / race.length;
  const chase =
    shots && count > 1 && progress >= 0.21 && progress < 0.43
      ? race.distanceAt(seconds, count - 1)
      : null;
  const targetDistance = chase ?? distance;
  const { position, forward, up } = race.pose(targetDistance);
  if (shots && progress >= 0.43) {
    camera.up.set(0, 1, 0);
    if (progress < 0.68) {
      const tail = race.distanceAt(seconds, count - 1) ?? distance;
      const focus = position.lerp(race.point(tail), 0.4);
      camera.position.copy(focus).add(shots.side);
      camera.position.y += 1.25;
      camera.lookAt(focus);
      return progress;
    }
    const lift = THREE.MathUtils.smootherstep(progress, 0.68, 0.97);
    const angle = (progress - 0.68) * 2.8;
    const halfFov =
      camera instanceof THREE.PerspectiveCamera
        ? Math.atan(
            Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)) *
              Math.min(1, camera.aspect)
          )
        : Math.PI / 6;
    const range = THREE.MathUtils.lerp(
      Math.min(7, shots.radius),
      shots.radius / Math.sin(halfFov),
      lift
    );
    const target = position.lerp(shots.center, lift);
    const elevation = 0.32 + lift * 0.89;
    camera.position
      .set(
        Math.sin(angle) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(angle) * Math.cos(elevation)
      )
      .multiplyScalar(range)
      .add(target);
    camera.lookAt(target);
    return progress;
  }
  // Follow the bend instead of swinging the camera outside the racing line.
  const gap = Math.min(1.65, race.length * 0.12);
  const behind = race.point(targetDistance - gap);
  if (!race.closed && targetDistance < gap)
    behind.addScaledVector(race.pose(0).forward, targetDistance - gap);
  camera.position.copy(behind).addScaledVector(up, 0.43);
  if (chase !== null)
    camera.position.addScaledVector(forward.clone().cross(up), 0.32);
  camera.position.y = Math.max(0.15, camera.position.y);
  camera.up.copy(up);
  camera.lookAt(position.addScaledVector(forward, 0.32));
  return progress;
}
