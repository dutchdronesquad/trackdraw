import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { updateOrbitClipping } from "@/components/canvas/preview3d/orbit-clipping";
import {
  fitPerspectiveBounds,
  PRESENTATION_FOV,
} from "@/lib/track/camera-framing";

describe("overview fog", () => {
  it.each([390 / 700, 1440 / 900, 0.2])(
    "keeps the whole course clear at aspect %s",
    (aspect) => {
      const bounds = new THREE.Box3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(80, 5, 65)
      );
      const frame = fitPerspectiveBounds(bounds, {
        fov: PRESENTATION_FOV,
        aspect,
      });
      const camera = new THREE.PerspectiveCamera(PRESENTATION_FOV, aspect);
      camera.position.copy(frame.position);
      const depth =
        camera.position.distanceTo(bounds.getCenter(new THREE.Vector3())) +
        bounds.getSize(new THREE.Vector3()).length() / 2;
      const fog = new THREE.Fog("#c2d7e0", 56, 280);
      updateOrbitClipping(camera, fog, depth);
      expect(fog.near).toBeGreaterThan(depth);
      expect(fog.far - fog.near).toBe(224);
      expect(camera.far).toBeGreaterThan(fog.far);
      updateOrbitClipping(camera, fog, 30);
      expect(fog.near).toBe(56);
      expect(fog.far).toBe(280);
    }
  );

  it("retains grid fog and safely supports scenes without linear fog", () => {
    const camera = new THREE.PerspectiveCamera();
    const fog = new THREE.Fog("white", 80, 260);
    updateOrbitClipping(camera, fog, 50);
    expect([fog.near, fog.far]).toEqual([80, 260]);
    updateOrbitClipping(camera, null, 800);
    expect(camera.far).toBe(900);
    const exponential = new THREE.FogExp2("white", 0.1);
    updateOrbitClipping(camera, exponential, 800);
    expect(exponential.density).toBe(0.1);
  });
});
