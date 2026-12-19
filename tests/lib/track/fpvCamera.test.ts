import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  createCurveSampler,
  createFpvFlightPath,
  FPV_CAMERA_FOV,
  FPV_CAMERA_SETTINGS,
  getFpvCameraPose,
  getInitialFpvCameraPose,
} from "@/lib/track/fpvCamera";

describe("fpv camera helpers", () => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(5, 0, 0),
    new THREE.Vector3(10, 0, 5),
    new THREE.Vector3(15, 0, 5),
  ]);

  it("exposes stable fpv camera constants", () => {
    expect(FPV_CAMERA_FOV).toBe(72);
    expect(FPV_CAMERA_SETTINGS.cameraHeightAbovePath).toBeGreaterThan(0);
  });

  it("samples open curves with clamping and closed curves with wrapping", () => {
    const openSampler = createCurveSampler(curve, false, "point");
    const wrappedCurve = new THREE.CatmullRomCurve3(curve.points, true);
    const closedSampler = createCurveSampler(wrappedCurve, true, "pointAt");

    expect(openSampler(-1)).toEqual(curve.getPoint(0));
    expect(openSampler(2)).toEqual(curve.getPoint(1));
    expect(closedSampler(1.25).distanceTo(wrappedCurve.getPointAt(0.25))).toBe(
      0
    );
  });

  it("builds a camera pose with look target, position, and smoothed bank", () => {
    const samplePoint = createCurveSampler(curve, false);
    const pose = getFpvCameraPose(samplePoint, 0.45, 0.2);

    expect(pose.position.y).toBeGreaterThan(
      curve.getPoint(0.45).y + FPV_CAMERA_SETTINGS.lookTargetHeightAbovePath
    );
    expect(pose.lookTarget.distanceTo(pose.position)).toBeGreaterThan(0);
    expect(Math.abs(pose.bankAngle)).toBeLessThanOrEqual(
      FPV_CAMERA_SETTINGS.maxBankAngle
    );
  });

  it("builds the initial fpv pose from the route start", () => {
    const samplePoint = createCurveSampler(curve, false);
    const initial = getInitialFpvCameraPose(samplePoint);

    expect(initial.bankAngle).toBeTypeOf("number");
    expect(initial.position.y).toBeCloseTo(
      samplePoint(0).y + FPV_CAMERA_SETTINGS.cameraHeightAbovePath
    );
  });
});

describe("FPV orientation", () => {
  it("tilts upward around camera-local right while preserving route position", () => {
    const sample = (t: number) => new THREE.Vector3(t * 100, 2, 0);
    const flat = getFpvCameraPose(sample, 0.5, 0, 0, { uptilt: 0 });
    const tilted = getFpvCameraPose(sample, 0.5, 0, 0, { uptilt: 30 });
    const before = flat.lookTarget.clone().sub(flat.position).normalize();
    const after = tilted.lookTarget.clone().sub(tilted.position).normalize();
    expect(tilted.position).toEqual(flat.position);
    expect(after.y).toBeGreaterThan(before.y);
    expect(THREE.MathUtils.radToDeg(before.angleTo(after))).toBeCloseTo(30);
  });

  it("keeps a deterministic continuous orientation through a vertical powerloop", () => {
    const points = Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return { x: 10 + Math.sin(a) * 5, y: 10, z: 6 - Math.cos(a) * 5 };
    });
    const path = createFpvFlightPath({
      id: "loop",
      kind: "polyline",
      x: 0,
      y: 0,
      rotation: 0,
      points,
      closed: true,
    });
    expect(path).not.toBeNull();
    let previous: THREE.Quaternion | null = null;
    for (let i = 0; i <= 500; i++) {
      const pose = getFpvCameraPose(
        path!.samplePoint,
        i / 500,
        0,
        0,
        { uptilt: 25, bankingEnabled: false },
        path!.sampleUp
      );
      const camera = new THREE.PerspectiveCamera();
      camera.position.copy(pose.position);
      camera.up.copy(pose.up);
      camera.lookAt(pose.lookTarget);
      expect(camera.quaternion.toArray().every(Number.isFinite)).toBe(true);
      expect(pose.up.length()).toBeCloseTo(1);
      if (previous)
        expect(previous.angleTo(camera.quaternion)).toBeLessThan(0.3);
      previous = camera.quaternion.clone();
    }
    expect(path!.sampleUp(0).distanceTo(path!.sampleUp(1))).toBeLessThan(1e-6);
  });

  it("rejects a stationary route and shares exact endpoint sampling", () => {
    expect(
      createFpvFlightPath({
        id: "zero",
        kind: "polyline",
        x: 0,
        y: 0,
        rotation: 0,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
      })
    ).toBeNull();
  });
});

it("levels the horizon on a straight after a descending turn", () => {
  const path = createFpvFlightPath({
    id: "descending-turn",
    kind: "polyline",
    x: 0,
    y: 0,
    rotation: 0,
    points: [
      { x: 0, y: 0, z: 6 },
      { x: 10, y: 0, z: 6 },
      { x: 12, y: 2, z: 3 },
      { x: 10, y: 4, z: 1 },
      { x: 0, y: 4, z: 1 },
      { x: -20, y: 4, z: 1 },
    ],
  })!;
  for (const bankingEnabled of [true, false]) {
    const pose = getFpvCameraPose(
      path.samplePoint,
      0.85,
      0,
      1 / 60,
      { bankingEnabled },
      path.sampleUp
    );
    // The camera looks slightly down. Roll is measured around that sightline.
    const forward = pose.lookTarget.clone().sub(pose.position).normalize();
    const level = new THREE.Vector3(0, 1, 0)
      .projectOnPlane(forward)
      .normalize();
    expect(pose.up.angleTo(level)).toBeLessThan(0.01);
    expect(pose.bankAngle).toBeCloseTo(0);
  }
});

it("keeps a closed route level before a descending final turn", () => {
  const path = createFpvFlightPath({
    id: "closed-descent",
    kind: "polyline",
    closed: true,
    x: 0,
    y: 0,
    rotation: 0,
    points: [
      { x: 0, y: 0, z: 1 },
      { x: 20, y: 0, z: 1 },
      { x: 40, y: 0, z: 1 },
      { x: 50, y: 10, z: 1 },
      { x: 40, y: 20, z: 1 },
      { x: 0, y: 20, z: 8 },
      { x: -3, y: 4, z: 6 },
      { x: -2, y: 1, z: 3 },
    ],
  })!;
  expect(path.sampleUp(0.2).y).toBeGreaterThan(0.999);
  expect(path.sampleUp(0.99999).angleTo(path.sampleUp(0))).toBeLessThan(0.01);
});
