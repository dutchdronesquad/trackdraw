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
  // Keep the camera on a smooth rail. Changing the lead must never switch
  // instantly between two lateral lines, even in a three-way pass.
  const distances = Array.from(
    { length: count },
    (_, i) =>
      race.distanceAt(seconds, i, count) ??
      (seconds < i * race.startGap ? 0 : race.length)
  );
  const front = Math.max(...distances);
  const rear = Math.min(...distances);
  const elapsed = seconds / race.duration(count);
  const progress = race.closed ? elapsed % 1 : Math.min(1, elapsed);
  const middle = (front + rear) / 2;
  const spread = front - rear;
  const span = Math.min(1.15, race.length * 0.055);
  function rail(d: number) {
    const p = race.point(d).multiplyScalar(0.5);
    for (const delta of [-span, span]) {
      const at = d + delta;
      const sample = race.point(at);
      if (!race.closed && (at < 0 || at > race.length)) {
        const end = at < 0 ? 0 : race.length;
        sample.addScaledVector(race.pose(end).forward, at - end);
      }
      p.addScaledVector(sample, 0.25);
    }
    return p;
  }
  if (shots && progress >= 0.43) {
    const lift = THREE.MathUtils.smootherstep(progress, 0.68, 0.97);
    const focus = rail(middle).lerp(shots.center, lift);
    const halfFov =
      camera instanceof THREE.PerspectiveCamera
        ? Math.atan(
            Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)) *
              Math.min(1, camera.aspect)
          )
        : Math.PI / 6;
    const side = shots.side
      .clone()
      .setLength(
        Math.max(shots.side.length(), (spread / 2 + 0.65) / Math.tan(halfFov))
      );
    side.y = 1.25;
    // Continue the same tracking shot into the overhead reveal.
    const range = THREE.MathUtils.lerp(
      side.length(),
      shots.radius / Math.sin(halfFov),
      lift
    );
    const angle = Math.atan2(side.x, side.z) + lift * 0.85;
    const elevation = THREE.MathUtils.lerp(
      Math.atan2(side.y, Math.hypot(side.x, side.z)),
      1.21,
      lift
    );
    camera.position
      .set(
        Math.sin(angle) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(angle) * Math.cos(elevation)
      )
      .multiplyScalar(range)
      .add(focus);
    camera.up.set(0, 1, 0);
    camera.lookAt(focus);
    return progress;
  }
  const pack = count > 1 && (!shots || progress >= 0.21);
  const target = pack ? middle : front;
  const gap = Math.min(pack ? 2.45 : 1.75, race.length * 0.14);
  const behind = rail((pack ? rear : front) - gap);
  const { up } = race.pose(target);
  up.multiplyScalar(2)
    .add(race.pose(target - span * 0.6).up)
    .add(race.pose(target + span * 0.6).up)
    .normalize();
  const focus = rail(target + Math.min(0.42, span));
  camera.position.copy(behind).addScaledVector(up, pack ? 0.76 : 0.45);
  camera.position.y = Math.max(0.15, camera.position.y);
  camera.up.copy(up);
  camera.lookAt(focus);
  return progress;
}
