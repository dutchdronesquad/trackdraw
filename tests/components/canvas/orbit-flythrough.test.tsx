import React, { createRef, useLayoutEffect } from "react";
import { create } from "@react-three/test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  OrbitCamera,
  type FrameTrack,
} from "@/components/canvas/preview3d/OrbitCamera";
import { DroneCamera } from "@/components/canvas/preview3d/flythrough";
import { DEFAULT_FPV_SETTINGS } from "@/lib/track/fpv-settings";
import type { CameraFrame } from "@/lib/track/camera-framing";
import { expectCleanConsole } from "../../helpers/console";
import type { PolylineShape } from "@/lib/types";

const expectedConsole = expectCleanConsole();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
});
afterEach(() => vi.unstubAllGlobals());

it.each([true, false])(
  "restores the orbit after a paused flight (mobile: %s)",
  async (mobileLayout) => {
    expectedConsole.warn(
      "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
    );
    const camera = new THREE.PerspectiveCamera(46);
    const controls = createRef<OrbitControlsImpl>();
    const savedFrame = createRef<CameraFrame>();
    const frameRef = createRef<FrameTrack>();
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
    const shapes = [route];
    let resumedPosition: THREE.Vector3 | undefined;
    function ResumeProbe({ fly }: { fly: boolean }) {
      useLayoutEffect(() => {
        if (!fly) resumedPosition = camera.position.clone();
      }, [fly]);
      return null;
    }
    const element = (fly: boolean, playing = false) => (
      <>
        {fly ? (
          <DroneCamera
            shapes={shapes}
            playing={playing}
            settings={DEFAULT_FPV_SETTINGS}
            onFinish={() => {}}
            onUnavailable={() => {}}
          />
        ) : null}
        <OrbitCamera
          active
          enabled={!fly}
          field={{ width: 80, height: 65 }}
          frameRef={frameRef}
          isTouchDevice={mobileLayout}
          mobileLayout={mobileLayout}
          orbitControlsRef={controls}
          savedFrame={savedFrame}
          shapes={shapes}
          showGizmo={false}
        />
        <ResumeProbe fly={fly} />
      </>
    );
    const renderer = await create(element(false), {
      camera,
      width: mobileLayout ? 390 : 1440,
      height: 844,
      beforeReturn: (canvas) => {
        Object.assign(canvas, {
          ownerDocument: { addEventListener() {}, removeEventListener() {} },
        });
      },
    });
    await renderer.advanceFrames(2, 1 / 60);
    const position = camera.position.clone();
    const quaternion = camera.quaternion.clone();
    const target = controls.current!.target.clone();
    await renderer.update(element(true, true));
    await renderer.advanceFrames(60, 1 / 60);
    await renderer.update(element(true));
    await renderer.advanceFrames(2, 1 / 60);
    expect(camera.position.distanceTo(position)).toBeGreaterThan(1);
    await renderer.update(element(false));
    expect(resumedPosition!.distanceTo(position)).toBeLessThan(1e-6);
    await renderer.advanceFrames(3, 1 / 60);
    expect(camera.position.distanceTo(position)).toBeLessThan(1e-6);
    expect(camera.quaternion.angleTo(quaternion)).toBeLessThan(1e-6);
    expect(camera.fov).toBe(46);
    expect(controls.current!.target.distanceTo(target)).toBeLessThan(1e-6);
    await renderer.unmount();
  }
);
