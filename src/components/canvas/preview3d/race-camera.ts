import * as THREE from "three";
import type { RacePlayback, RacePass } from "@/lib/track/race-playback";

export type RaceView = "follow" | "director" | "orbit";

// Build the edit from the simulated race. Leave room before and after each
// duel and avoid a cascade of short cuts when several pilots swap positions.
function directLap(race: RacePlayback, lap: number) {
  const duration = race.duration;
  const half = Math.min(0.085, 1.45 / duration);
  const highlights: RacePass[] = [];
  if (duration >= 6) {
    for (const pass of race.passes(lap)) {
      if (pass.progress < half + 0.05 || pass.progress + half > 0.83) continue;
      if (
        !pass.lead &&
        race
          .passes(lap)
          .some(
            (p) => p.lead && Math.abs(p.progress - pass.progress) < 3 * half
          )
      )
        continue;
      if (
        highlights.every((p) => Math.abs(p.progress - pass.progress) > 3 * half)
      )
        highlights.push(pass);
    }
  }
  const shots = highlights.map((pass) => {
    const tangent = race
      .point(pass.distance + 1.7)
      .sub(race.point(pass.distance - 1.7));
    const yaw = Math.atan2(tangent.x, tangent.z);
    const sign = pass.attacker === 1 ? -1 : 1;
    return { ...pass, yaw, sign, half };
  });
  return shots;
}

// Slow through the actual pass, picking up time either side. The quintic
// envelope joins normal playback at unit speed, with no change in lap length.
export function cinematicTime(
  race: RacePlayback,
  seconds: number,
  shots: ReturnType<typeof planRaceShots>
) {
  if (race.source === "recorded") return seconds;
  const duration = race.duration;
  const lap = race.closed ? Math.floor(seconds / duration) : 0;
  const phase = seconds / duration - lap;
  const duel = shots
    .duels(lap)
    .find((p) => Math.abs(phase - p.progress) < p.half);
  if (!duel) return seconds;
  const u = (phase - duel.progress) / duel.half;
  return seconds - duration * duel.half * 0.49 * u * (1 - u * u) ** 2;
}

// All cuts and camera positions depend only on lap progress. Export, pause and
// replay must not depend on the previous frame or on device frame rate.
export function planRaceShots(race: RacePlayback) {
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
  let cached = -1,
    duels: ReturnType<typeof directLap> = [];
  return {
    center,
    radius,
    side,
    duels(lap: number) {
      if (cached !== lap) {
        duels = directLap(race, lap);
        cached = lap;
      }
      return duels;
    },
  };
}

export function frameRace(
  camera: THREE.Camera,
  race: RacePlayback,
  seconds: number,
  count: number,
  shots: ReturnType<typeof planRaceShots> | null
) {
  // Keep the camera on a smooth rail. Changing the lead must never switch
  // instantly between two lateral lines, even in a three-way pass.
  const samples = Array.from({ length: count }, (_, i) =>
    race.distanceAt(seconds, i, count)
  );
  const distances = samples.filter((d): d is number => d !== null);
  const front = distances.length ? Math.max(...distances) : 0;
  const rear = distances.length ? Math.min(...distances) : 0;
  const elapsed = seconds / race.duration;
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
  const duels =
    shots && count > 1
      ? shots.duels(race.closed ? Math.floor(elapsed) : 0)
      : [];
  const final = duels.at(-1);
  const finishDuel =
    final && final.progress + final.half > 0.68 ? final : undefined;
  const duel =
    duels.find((p) => Math.abs(progress - p.progress) < p.half) ??
    (finishDuel && progress > finishDuel.progress ? finishDuel : undefined);
  if (shots && (duel || progress >= 0.43)) {
    const focus = rail(middle);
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
    side.applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      0.9 * THREE.MathUtils.smootherstep(progress, 0.43, 0.7) - 0.45
    );
    side.y = 1.25;
    const a = duel ? samples[duel.attacker] : null;
    const b = duel ? samples[duel.defender] : null;
    if (duel && a != null && b != null) {
      focus
        .copy(race.racerPoint(a, duel.attacker))
        .lerp(race.racerPoint(b, duel.defender), 0.5);
      // Arc from a low trailing three-quarter shot to a side view. Hold
      // a world-space heading through the bank so the horizon stays level.
      const u = THREE.MathUtils.smootherstep(
        progress,
        duel.progress - duel.half,
        duel.progress + duel.half
      );
      const angle = duel.yaw + Math.PI + duel.sign * (0.62 + u * 1.12);
      const portrait =
        camera instanceof THREE.PerspectiveCamera
          ? Math.max(1, 1 / camera.aspect)
          : 1;
      const range = (2.25 + 0.6 * Math.abs(a - b) + 0.6 * (1 - u)) * portrait;
      side.set(
        Math.sin(angle) * range,
        0.36 + 0.83 * u,
        Math.cos(angle) * range
      );
    }
    const lift = THREE.MathUtils.smootherstep(
      progress,
      finishDuel ? finishDuel.progress + 0.015 : 0.68,
      0.97
    );
    focus.lerp(shots.center, lift);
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
  const pack = count > 1;
  const launch =
    shots && pack ? 1 - THREE.MathUtils.smootherstep(progress, 0, 0.18) : 0;
  const target = pack ? middle : front;
  const gap = Math.min(pack ? 2.45 - 0.58 * launch : 1.75, race.length * 0.14);
  const behind = rail((pack ? rear : front) - gap);
  const { up } = race.pose(target);
  up.multiplyScalar(2)
    .add(race.pose(target - span * 0.6).up)
    .add(race.pose(target + span * 0.6).up)
    .normalize();
  const focus = rail(target + Math.min(0.42, span));
  camera.position
    .copy(behind)
    .addScaledVector(up, pack ? 0.76 - 0.39 * launch : 0.45);
  camera.position.y = Math.max(0.15, camera.position.y);
  camera.up.copy(up);
  camera.lookAt(focus);
  return progress;
}
