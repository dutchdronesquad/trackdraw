import * as THREE from "three";
import type { RacePlayback } from "@/lib/track/race-playback";

import { directCamera, type planRaceShots } from "./race-director";
export type RaceView = "director" | "follow" | "orbit" | "top";
export type FlyCamera = "fpv" | RaceView;

export function frameRace(
  camera: THREE.Camera,
  race: RacePlayback,
  seconds: number,
  count: number,
  shots: ReturnType<typeof planRaceShots> | null
) {
  if (shots) return directCamera(camera, race, seconds, count, shots);
  if (race.takeoff && seconds < 0) {
    const d = race.takeoff.distanceAt(seconds, 0, count) ?? 0;
    const target = race.racerPoint(d, 0);
    const direction = race
      .racerPoint(Math.min(0, d + 1), 0)
      .sub(race.racerPoint(Math.max(-race.takeoff.distance, d - 1), 0))
      .setY(0)
      .normalize();
    camera.position.copy(target).addScaledVector(direction, -3.3);
    camera.position.y += 1.3;
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    return;
  }
  const samples = Array.from({ length: count }, (_, i) =>
    race.distanceAt(seconds, i, count)
  );
  const distances = samples.filter((d): d is number => d !== null);
  const front = distances.length ? Math.max(...distances) : 0;
  const rear = distances.length ? Math.min(...distances) : 0;
  const middle = (front + rear) / 2;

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
  const pack = count > 1;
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
}
