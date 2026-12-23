import { getLeadIn } from "./lead-in";
import * as THREE from "three";
import { getPolylineCurve3Derived } from "./polyline-derived-3d";
import type { PolylineShape } from "@/lib/types";
import {
  DEFAULT_FPV_SETTINGS,
  normalizeFpvSettings,
  type FpvSettings,
} from "./fpv-settings";

export const FPV_CAMERA_FOV = DEFAULT_FPV_SETTINGS.fov;

export const FPV_CAMERA_SETTINGS = {
  cameraHeightAbovePath: 0.45,
  cameraBackOffset: 0.28,
  lookTargetHeightAbovePath: -0.08,
  baseLookAhead: 0.03,
  turnLookAheadReduction: 0.012,
  bankIntensity: 1.7,
  maxBankAngle: 0.5,
} as const;

type SampleMode = "point" | "pointAt";

export function createCurveSampler(
  curve: THREE.CatmullRomCurve3,
  closed: boolean,
  mode: SampleMode = "point"
) {
  return (t: number) => {
    const clamped = closed ? ((t % 1) + 1) % 1 : THREE.MathUtils.clamp(t, 0, 1);

    return mode === "pointAt"
      ? curve.getPointAt(clamped)
      : curve.getPoint(clamped);
  };
}

export function getFpvCameraPose(
  samplePoint: (t: number) => THREE.Vector3,
  t: number,
  previousBankAngle = 0,
  delta = 1 / 60,
  options?: Partial<FpvSettings>,
  sampleUp?: (t: number) => THREE.Vector3,
  airborne = 1,
  maneuver?: { direction: THREE.Vector3; weight: number }
) {
  const settings = normalizeFpvSettings(options);
  const pos = samplePoint(t);
  const behind = samplePoint(t - 0.015);
  const ahead = samplePoint(t + 0.015);
  const farAhead = samplePoint(t + 0.03);
  const incoming = ahead.clone().sub(behind).setY(0);
  const farOutgoing = farAhead.clone().sub(pos).setY(0);
  const turnStrength =
    incoming.lengthSq() > 1e-6 && farOutgoing.lengthSq() > 1e-6
      ? Math.abs(incoming.clone().normalize().cross(farOutgoing.normalize()).y)
      : 0;
  const lookAheadOffset = Math.max(
    0.014,
    FPV_CAMERA_SETTINGS.baseLookAhead -
      turnStrength * FPV_CAMERA_SETTINGS.turnLookAheadReduction
  );
  const lookTarget = samplePoint(t + lookAheadOffset);
  const tangent = lookTarget.clone().sub(behind);
  const outgoing = lookTarget.clone().sub(pos).setY(0);

  let bankTarget = 0;
  if (incoming.lengthSq() > 1e-6 && outgoing.lengthSq() > 1e-6) {
    incoming.normalize();
    outgoing.normalize();
    bankTarget = THREE.MathUtils.clamp(
      incoming.clone().cross(outgoing).y * FPV_CAMERA_SETTINGS.bankIntensity,
      -FPV_CAMERA_SETTINGS.maxBankAngle,
      FPV_CAMERA_SETTINGS.maxBankAngle
    );
  }

  const weight = (maneuver?.weight ?? 0) * airborne;
  // Horizontal projections reverse at a vertical tangent. Keep turn banking
  // on the approaches and let the transported frame carry the maneuver.
  bankTarget *= 1 - weight;

  // k ≈ 9.05 preserves the ~60fps feel: 1 - exp(-9.05/60) ≈ 0.14
  const bankAngle = THREE.MathUtils.lerp(
    previousBankAngle,
    bankTarget,
    1 - Math.exp(-9.05 * delta)
  );
  const tangentOffset =
    tangent.lengthSq() > 1e-6
      ? tangent
          .normalize()
          .multiplyScalar(FPV_CAMERA_SETTINGS.cameraBackOffset * airborne)
      : new THREE.Vector3();
  const up = sampleUp?.(t) ?? new THREE.Vector3(0, 1, 0);
  const position = (maneuver ? pos.clone() : pos).sub(tangentOffset);
  position.y += FPV_CAMERA_SETTINGS.cameraHeightAbovePath;
  // Start just above the 8 cm pads, then blend into the normal chase pose.
  if (airborne < 1)
    position.y = THREE.MathUtils.lerp(0.16, position.y, airborne);
  lookTarget.y += FPV_CAMERA_SETTINGS.lookTargetHeightAbovePath;

  // Transported up avoids the world-up singularity in vertical maneuvers.
  const forward = lookTarget.clone().sub(position);
  if (forward.lengthSq() < 1e-10) forward.copy(ahead).sub(behind);
  if (forward.lengthSq() < 1e-10) forward.set(0, 0, -1);
  forward.normalize();
  if (maneuver) {
    // The usual look-ahead scales with lap length and can look across
    // an entire loop. Follow the local tangent and rotate the chase
    // offset with the camera instead of staying above an inverted drone.
    const { direction } = maneuver;
    const chase = pos
      .addScaledVector(direction, -FPV_CAMERA_SETTINGS.cameraBackOffset)
      .addScaledVector(up, FPV_CAMERA_SETTINGS.cameraHeightAbovePath);
    position.lerp(chase, weight);
    forward.lerp(direction, weight).normalize();
  }
  const right = forward.clone().cross(up);
  if (right.lengthSq() < 1e-10) right.set(1, 0, 0).cross(forward);
  right.normalize();
  up.crossVectors(right, forward).normalize();
  const tilt = THREE.MathUtils.degToRad(settings.uptilt);
  forward.applyAxisAngle(right, tilt);
  up.applyAxisAngle(right, tilt);
  lookTarget.copy(position).add(forward);

  return {
    bankAngle: settings.bankingEnabled ? bankAngle : 0,
    lookTarget,
    position,
    up,
  };
}

export function getInitialFpvCameraPose(
  samplePoint: (t: number) => THREE.Vector3
) {
  return getFpvCameraPose(samplePoint, 0, 0);
}

/** Shared preview/export curve, arc-length sampler and deterministic orientation. */
export const FPV_PATH_HEIGHT_OFFSET = 0.6;
export function createFpvFlightPath(
  path: PolylineShape,
  options?: { lapOnly?: boolean; heightOffset?: number }
) {
  const lapOnly = options?.lapOnly && path.closed;
  const derived = getPolylineCurve3Derived(path, {
    seamless: lapOnly,
    heightOffset: options?.heightOffset ?? FPV_PATH_HEIGHT_OFFSET,
    samplesPerSegment: 18,
    density: 12,
  });
  if (!derived) return null;
  const branch = lapOnly ? null : getLeadIn(path);
  const lap = derived.curve;
  let curve = lap;
  if (branch) {
    const entry = branch.samples.map(
      (p) =>
        new THREE.Vector3(
          p.x,
          Math.max(0, p.z ?? 0) +
            (options?.heightOffset ?? FPV_PATH_HEIGHT_OFFSET),
          p.y
        )
    );
    // Join the incoming straight before gate 1, then make one complete
    // circuit. Keep the lap geometry separate for drawing and measurement.
    const controls = [...entry, ...lap.points, lap.points[0]].filter(
      (p, i, all) => !i || p.distanceToSquared(all[i - 1]) > 1e-12
    );
    curve = new THREE.CatmullRomCurve3(controls, false, "centripetal");
    curve.arcLengthDivisions = lap.arcLengthDivisions + entry.length * 3;
  }
  const length = curve.getLength();
  if (!Number.isFinite(length) || length < 1e-6) return null;
  const closed = Boolean(path.closed) && !branch;
  const samplePoint = createCurveSampler(curve, closed, "pointAt");
  // The flight stops at the timing gate, but the camera still looks
  // through it. Continue only the look-ahead along the lap, in metres.
  const lapLength = branch ? lap.getLength() : 0;
  const cameraSample =
    lapLength > 0
      ? (t: number) =>
          t > 1
            ? lap.getPointAt((((t - 1) * length) / lapLength) % 1)
            : samplePoint(t)
      : samplePoint;
  // Bounded parallel transport: evaluate once per changed route, never per frame.
  const count = Math.min(2048, Math.max(256, derived.segmentCount));
  const tangents = Array.from({ length: count + 1 }, (_, i) =>
    curve.getTangentAt(i / count).normalize()
  );
  const ups: THREE.Vector3[] = [];
  const initial = new THREE.Vector3(0, 1, 0);
  if (Math.abs(initial.dot(tangents[0])) > 0.99) initial.set(0, 0, 1);
  initial.addScaledVector(tangents[0], -initial.dot(tangents[0])).normalize();
  ups.push(initial);
  const rotation = new THREE.Quaternion();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const tiltAxis = new THREE.Vector3();
  // Relax residual roll over two metres, independent of sampling density.
  const recovery = 1 - Math.exp(-length / count / 2);
  for (let i = 1; i <= count; i++) {
    rotation.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const up = ups[i - 1].clone().applyQuaternion(rotation);
    up.addScaledVector(tangents[i], -up.dot(tangents[i])).normalize();
    // The cross product fades at vertical and vanishes when inverted, so
    // a powerloop can pass through both poles without a horizon flip.
    const roll = tangents[i].dot(tiltAxis.crossVectors(up, worldUp));
    // Do not unwind an inverted frame halfway through a loop.
    const level = THREE.MathUtils.smoothstep(up.y, 0, 0.6);
    up.applyAxisAngle(tangents[i], roll * recovery * level);
    ups.push(up);
  }
  if (closed) {
    const correction = Math.atan2(
      tangents[0].dot(ups[count].clone().cross(ups[0])),
      ups[count].dot(ups[0])
    );
    // Blend the seam locally so the final turn cannot tilt the entire lap.
    const blendStart = Math.max(0, 1 - 6 / length);
    for (let i = 1; i <= count; i++) {
      const weight = THREE.MathUtils.smoothstep(i / count, blendStart, 1);
      ups[i].applyAxisAngle(tangents[i], correction * weight);
    }
  }
  const maneuverAt = createManeuverSampler(
    tangents,
    ups,
    length,
    closed,
    cameraSample
  );
  const sampleUp = (t: number) => {
    const u =
      (closed ? ((t % 1) + 1) % 1 : THREE.MathUtils.clamp(t, 0, 1)) * count;
    const index = Math.min(count - 1, Math.floor(u));
    return ups[index]
      .clone()
      .lerp(ups[index + 1], u - index)
      .normalize();
  };
  // Accelerate from rest over the first few metres. The extra time is
  // shared by playback, scrubbing and video without stretching the lap.
  const ramp = branch ? Math.min(3.5, branch.length * 0.45) : 0;
  const playbackLength = length + ramp;
  const poseAt = (
    progress: number,
    bank: number,
    delta: number,
    settings: FpvSettings
  ) => {
    const elapsed = progress * playbackLength;
    const distance =
      elapsed < 2 * ramp && ramp > 0
        ? (elapsed * elapsed) / (4 * ramp)
        : elapsed - ramp;
    const lift =
      ramp > 0 ? THREE.MathUtils.smoothstep(elapsed, 0, 2 * ramp) : 1;
    const t = ramp ? distance / length : progress;
    return getFpvCameraPose(
      cameraSample,
      t,
      bank,
      delta,
      settings,
      sampleUp,
      lift,
      maneuverAt?.(t)
    );
  };
  return {
    ...derived,
    curve,
    lap,
    length,
    playbackLength,
    /** Part of the playback length before the lap starts, 0 without a lead-in. */
    leadLength: branch ? playbackLength - lapLength : 0,
    poseAt,
    closed,
    samplePoint,
    sampleUp,
  };
}

// A tilted up vector also captures the inverted top, where pitch alone
// briefly reads zero. Fade over metres, independently of lap length or fps.
function createManeuverSampler(
  tangents: THREE.Vector3[],
  ups: THREE.Vector3[],
  length: number,
  closed: boolean,
  samplePoint: (t: number) => THREE.Vector3
) {
  const count = ups.length - 1;
  const step = length / count;
  const threshold = Math.sin(THREE.MathUtils.degToRad(50));
  const isVertical = (up: THREE.Vector3, i: number) =>
    Math.abs(tangents[i].y) >= threshold || up.y < 0;
  if (!ups.some(isVertical)) return;

  // Distance to the nearest steep or inverted section. A second pass
  // carries distances across the start/finish gate on closed laps.
  const distances = ups.map((up, i) => (isVertical(up, i) ? 0 : Infinity));
  for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
    if (closed)
      distances[0] = distances[count] = Math.min(
        distances[0],
        distances[count]
      );
    for (let i = 1; i <= count; i++)
      distances[i] = Math.min(distances[i], distances[i - 1] + step);
    for (let i = count - 1; i >= 0; i--)
      distances[i] = Math.min(distances[i], distances[i + 1] + step);
  }
  const span = Math.min(0.5 / length, 0.03);
  return (t: number) => {
    const u = THREE.MathUtils.clamp(t, 0, 1) * count;
    const index = Math.min(count - 1, Math.floor(u));
    const distance = THREE.MathUtils.lerp(
      distances[index],
      distances[index + 1],
      u - index
    );
    if (distance >= 8) return undefined;
    const direction = samplePoint(t + span)
      .sub(samplePoint(t - span))
      .normalize();
    return {
      direction,
      weight: 1 - THREE.MathUtils.smoothstep(distance, 2, 8),
    };
  };
}
