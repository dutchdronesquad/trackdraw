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

  it.each([30, 60])(
    "joins the moving route without a stationary frame at %i fps",
    async (fps) => {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
      expectedConsole.warn(
        "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
      );
      const camera = new THREE.PerspectiveCamera(46);
      camera.position.set(-20.28, 35, 20);
      const renderer = await create(
        <DroneCamera
          shapes={[route]}
          playing
          settings={DEFAULT_FPV_SETTINGS}
          onFinish={vi.fn()}
          onUnavailable={vi.fn()}
        />,
        { camera }
      );
      await renderer.advanceFrames(fps, 1 / fps);
      expect(camera.fov).toBeLessThan(DEFAULT_FPV_SETTINGS.fov);
      expect(useFlythroughPlayback.getState().progress).toBe(0);
      const speeds = [];
      for (let i = 0; i < fps; i++) {
        const before = camera.position.clone();
        await renderer.advanceFrames(1, 1 / fps);
        speeds.push(camera.position.distanceTo(before) * fps);
      }
      expect(Math.min(...speeds)).toBeGreaterThan(3);
      expect(speeds.at(-1)).toBeCloseTo(DEFAULT_FPV_SETTINGS.speedMps);
      expect(camera.fov).toBe(DEFAULT_FPV_SETTINGS.fov);
      expect(useFlythroughPlayback.getState().progress).toBeGreaterThan(0);
      await renderer.unmount();
    }
  );

  it.each([30, 60])(
    "keeps moving at flight speed into the return at %i fps",
    async (fps) => {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
      expectedConsole.warn(
        "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
      );
      const camera = new THREE.PerspectiveCamera(46);
      camera.position.set(-20, 35, 20);
      const orbit = camera.clone();
      const returned = vi.fn();
      const element = (returning: boolean) => (
        <DroneCamera
          shapes={[route]}
          playing
          returning={returning}
          onReturned={returned}
          settings={DEFAULT_FPV_SETTINGS}
          onFinish={vi.fn()}
          onUnavailable={vi.fn()}
        />
      );
      const renderer = await create(element(false), { camera });
      await renderer.advanceFrames(3 * fps, 1 / fps);
      const start = camera.position.clone();
      const progress = useFlythroughPlayback.getState().progress;
      await renderer.update(element(true));
      expect(camera.position).toEqual(start);
      await renderer.advanceFrames(1, 1 / fps);
      expect((camera.position.x - start.x) * fps).toBeCloseTo(
        DEFAULT_FPV_SETTINGS.speedMps,
        0
      );
      await renderer.advanceFrames(Math.round(fps * 1.35), 1 / fps);
      expect(returned).not.toHaveBeenCalled();
      expect(useFlythroughPlayback.getState().progress).toBe(progress);
      await renderer.advanceFrames(fps, 1 / fps);
      expect(returned).toHaveBeenCalledOnce();
      expect(camera.position).toEqual(orbit.position);
      expect(camera.fov).toBe(orbit.fov);
      await renderer.unmount();
    }
  );

  it.each(["approach", "paused", "seek"])(
    "flies back from %s without losing the original lens or position",
    async (scenario) => {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
      expectedConsole.warn(
        "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
      );
      const camera = new THREE.PerspectiveCamera(46);
      camera.position.set(20, 40, 50);
      camera.lookAt(12, 0, 15);
      const orbit = camera.clone();
      const returned = vi.fn();
      const element = (returning = false, playing = true) => (
        <DroneCamera
          shapes={[route]}
          playing={playing}
          returning={returning}
          onReturned={returned}
          settings={DEFAULT_FPV_SETTINGS}
          onFinish={vi.fn()}
          onUnavailable={vi.fn()}
        />
      );
      const renderer = await create(element(), { camera });
      expect(camera.position).toEqual(orbit.position);
      await renderer.advanceFrames(24, 1 / 60);
      expect(camera.position.distanceTo(orbit.position)).toBeGreaterThan(1);
      expect(camera.fov).toBeGreaterThan(orbit.fov);
      expect(camera.fov).toBeLessThan(DEFAULT_FPV_SETTINGS.fov);
      expect(useFlythroughPlayback.getState().progress).toBe(0);
      if (scenario === "paused") {
        await renderer.update(element(false, false));
        await renderer.advanceFrames(105, 1 / 60);
        expect(camera.fov).toBe(DEFAULT_FPV_SETTINGS.fov);
        expect(camera.position.x).toBeCloseTo(-0.28);
        expect(useFlythroughPlayback.getState().progress).toBe(0);
      }
      if (scenario === "seek") {
        useFlythroughPlayback.getState().seek(0.5);
        expect(camera.position.x).toBeCloseTo(35 - 0.28);
        await renderer.advanceFrames(10, 1 / 60);
        expect(useFlythroughPlayback.getState().progress).toBeGreaterThan(0.5);
      }
      const start = camera.clone();
      await renderer.update(element(true, false));
      expect(camera.position).toEqual(start.position);
      await renderer.advanceFrames(18, 1 / 60);
      expect(camera.position.distanceTo(orbit.position)).toBeLessThan(
        start.position.distanceTo(orbit.position)
      );
      expect(returned).not.toHaveBeenCalled();
      await renderer.advanceFrames(110, 1 / 60);
      expect(returned).toHaveBeenCalledOnce();
      expect(camera.position).toEqual(orbit.position);
      expect(camera.quaternion.angleTo(orbit.quaternion)).toBeLessThan(1e-6);
      expect(camera.fov).toBe(orbit.fov);
      await renderer.unmount();
    }
  );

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
