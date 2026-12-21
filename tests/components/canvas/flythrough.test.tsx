import React from "react";
import { create } from "@react-three/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { DroneCamera } from "@/components/canvas/preview3d/flythrough";
import { DEFAULT_FPV_SETTINGS } from "@/lib/track/fpv-settings";
import { createFpvFlightPath, getFpvCameraPose } from "@/lib/track/fpvCamera";
import type { PolylineShape } from "@/lib/types";
import { useFlythroughPlayback } from "@/store/flythrough-playback";
import { expectCleanConsole } from "../../helpers/console";

const expectedConsole = expectCleanConsole();
beforeEach(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));
afterEach(() => vi.unstubAllGlobals());

const route: PolylineShape = {
  id: "route",
  kind: "polyline",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 0, y: 0 },
    { x: 70, y: 0 },
  ],
};

describe("live FPV camera lifecycle", () => {
  it("applies paused settings without restarting, matches shared export poses and restores orbit", async () => {
    expectedConsole.warn(
      "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
    );
    const camera = new THREE.PerspectiveCamera(46);
    camera.position.set(20, 40, 50);
    camera.lookAt(12, 0, 15);
    const position = camera.position.clone();
    const quaternion = camera.quaternion.clone();
    const finish = vi.fn();
    let settings = { ...DEFAULT_FPV_SETTINGS, bankingEnabled: false };
    const element = (playing: boolean, shapes = [route]) => (
      <DroneCamera
        shapes={shapes}
        playing={playing}
        settings={settings}
        onFinish={finish}
        onUnavailable={finish}
      />
    );
    const renderer = await create(element(true), { camera });
    await renderer.advanceFrames(60, 1 / 60);
    const path = createFpvFlightPath(route)!;
    const pose = getFpvCameraPose(
      path.samplePoint,
      7 / path.length,
      0,
      0,
      settings,
      path.sampleUp
    );
    expect(camera.position.distanceTo(pose.position)).toBeLessThan(1e-6);
    await renderer.update(element(false));
    const paused = camera.position.clone();
    await renderer.advanceFrames(30, 1 / 30);
    expect(camera.position).toEqual(paused);
    const beforeTilt = camera.quaternion.clone();
    settings = { ...settings, fov: 95, uptilt: 30 };
    await renderer.update(element(false));
    expect(camera.fov).toBe(95);
    expect(camera.position).toEqual(paused);
    expect(beforeTilt.angleTo(camera.quaternion)).toBeCloseTo(Math.PI / 6);
    await renderer.update(element(true));
    await renderer.advanceFrames(30, 1 / 30);
    const resumed = getFpvCameraPose(
      path.samplePoint,
      14 / path.length,
      0,
      0,
      settings,
      path.sampleUp
    );
    expect(camera.position.distanceTo(resumed.position)).toBeLessThan(1e-6);
    await renderer.unmount();
    expect(camera.position).toEqual(position);
    expect(camera.quaternion.angleTo(quaternion)).toBeLessThan(1e-7);
    expect(camera.fov).toBe(46);
  });

  it("finishes an open route, restarts on play and clears progress for another route", async () => {
    expectedConsole.warn(
      "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
    );
    const camera = new THREE.PerspectiveCamera();
    const finish = vi.fn();
    const element = (playing: boolean, shapes = [route]) => (
      <DroneCamera
        shapes={shapes}
        playing={playing}
        settings={DEFAULT_FPV_SETTINGS}
        onFinish={finish}
        onUnavailable={finish}
      />
    );
    const renderer = await create(element(true), { camera });
    await renderer.advanceFrames(1, 11);
    expect(finish).toHaveBeenCalledOnce();
    await renderer.update(element(false));
    await renderer.update(element(true));
    await renderer.advanceFrames(1, 1);
    expect(camera.position.x).toBeCloseTo(7 - 0.28);
    const other = {
      ...route,
      id: "other",
      points: [
        { x: 20, y: 5 },
        { x: 30, y: 5 },
      ],
    };
    await renderer.update(element(false, [other]));
    expect(camera.position.x).toBeCloseTo(20 - 0.28);
    await renderer.update(element(false, []));
    expect(finish).toHaveBeenCalledTimes(2);
    await renderer.unmount();
  });

  it("holds the start through the entry fade, allows seeking and fades back on exit", async () => {
    expectedConsole.warn(
      "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
    );
    const camera = new THREE.PerspectiveCamera(46);
    camera.position.set(20, 40, 50);
    const orbit = camera.position.clone();
    const start = vi.fn();
    const active = vi.fn(() => true);
    const cancel = vi.fn(() => active.mockReturnValue(false));
    const renderer = await create(
      <DroneCamera
        shapes={[route]}
        playing
        transitionRef={{ current: { start, active, cancel } }}
        settings={DEFAULT_FPV_SETTINGS}
        onFinish={vi.fn()}
        onUnavailable={vi.fn()}
      />,
      { camera }
    );
    expect(start).toHaveBeenCalledOnce();
    const first = camera.position.clone();
    expect(first.distanceTo(orbit)).toBeGreaterThan(1);
    await renderer.advanceFrames(20, 1 / 60);
    expect(camera.position).toEqual(first);
    expect(useFlythroughPlayback.getState().progress).toBe(0);
    useFlythroughPlayback.getState().seek(0.5);
    expect(cancel).toHaveBeenCalledOnce();
    expect(useFlythroughPlayback.getState().progress).toBe(0.5);
    await renderer.advanceFrames(10, 1 / 60);
    expect(useFlythroughPlayback.getState().progress).toBeGreaterThan(0.5);
    await renderer.unmount();
    expect(start).toHaveBeenCalledTimes(2);
    expect(camera.position).toEqual(orbit);
    expect(camera.fov).toBe(46);
  });

  it("publishes lap progress for the controls and follows a scrub", async () => {
    expectedConsole.warn(
      "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
    );
    const camera = new THREE.PerspectiveCamera();
    const settings = { ...DEFAULT_FPV_SETTINGS, bankingEnabled: false };
    const element = (playing: boolean) => (
      <DroneCamera
        shapes={[route]}
        playing={playing}
        settings={settings}
        onFinish={vi.fn()}
        onUnavailable={vi.fn()}
      />
    );
    const path = createFpvFlightPath(route)!;
    const renderer = await create(element(true), { camera });
    await renderer.advanceFrames(60, 1 / 60);
    const playback = useFlythroughPlayback.getState();
    expect(playback.durationSeconds).toBeCloseTo(path.length / 7);
    expect(playback.progress).toBeCloseTo(7 / path.length, 1);
    await renderer.update(element(false));
    useFlythroughPlayback.getState().seek(0.5);
    const scrubbed = getFpvCameraPose(
      path.samplePoint,
      0.5,
      0,
      0,
      settings,
      path.sampleUp
    );
    expect(camera.position.distanceTo(scrubbed.position)).toBeLessThan(1e-6);
    expect(useFlythroughPlayback.getState().seekRequest).toBeNull();
    await renderer.unmount();
    expect(useFlythroughPlayback.getState().durationSeconds).toBeNull();
  });
});
