import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  createBannerModel,
  createConeModel,
  createDiveGateModel,
  createUprightFrameModel,
  getConeHeight,
  type ObstacleModel,
} from "@/lib/track/obstacle-models";

function hits(
  model: ObstacleModel,
  origin: [number, number, number],
  direction: [number, number, number] = [0, 0, -1]
) {
  model.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(
    new THREE.Vector3(...origin),
    new THREE.Vector3(...direction)
  );
  return ray.intersectObject(model.group, true).length > 0;
}

describe("TrackDraw obstacle models", () => {
  it("keeps the stated gate opening clear", () => {
    const gate = createUprightFrameModel({
      width: 2,
      openingHeight: 2,
      color: "#3b82f6",
    });
    expect(hits(gate, [0, 0.1, 5])).toBe(false);
    expect(hits(gate, [0.98, 1, 5])).toBe(false);
    expect(hits(gate, [0, 1.98, 5])).toBe(false);
    expect(hits(gate, [1.02, 1, 5])).toBe(true);
    expect(hits(gate, [0, 2.02, 5])).toBe(true);
  });

  it("closes the frame and stands on legs while it is raised", () => {
    const tower = createUprightFrameModel({
      width: 2,
      openingHeight: 2,
      color: "#ec4899",
    });
    tower.setElevation(1.5);
    expect(hits(tower, [0, 2.5, 5])).toBe(false);
    expect(hits(tower, [0, 1.4, 5])).toBe(true);
    expect(hits(tower, [0, 0.6, 5])).toBe(false);
    expect(hits(tower, [1.17, 0.6, 5])).toBe(true);
    tower.setElevation(0);
    expect(hits(tower, [0, 0.1, 5])).toBe(false);
    expect(hits(tower, [1.17, 0.6, 5])).toBe(true);
  });

  it("tilts the dive gate and hides legs that would be underground", () => {
    const dive = createDiveGateModel({
      size: 2.8,
      elevation: 3,
      tilt: 0,
      color: "#14b8a6",
    });
    expect(hits(dive, [0, 10, 0], [0, -1, 0])).toBe(false);
    expect(hits(dive, [1.5, 10, 0], [0, -1, 0])).toBe(true);
    const supports = dive.group.children.slice(1);
    expect(supports.every((support) => support.visible)).toBe(true);
    dive.setPose({ elevation: 1, tilt: 90 });
    expect(supports.filter((support) => support.visible)).toHaveLength(2);
  });

  it("matches the reported cone height", () => {
    const cone = createConeModel({ radius: 0.2, color: "#f97316" });
    const box = new THREE.Box3().setFromObject(cone.group);
    expect(box.max.y).toBeCloseTo(getConeHeight(0.2));
    expect(box.max.x).toBeCloseTo(0.2);
  });

  it("points the banner chevrons the same way as in 2D", () => {
    const banner = createBannerModel({ width: 3, height: 2, color: "#eab308" });
    const trim = banner.group.children[1] as THREE.Mesh<THREE.ExtrudeGeometry>;
    const shapes = [trim.geometry.parameters.shapes].flat();
    // After both hems: each chevron's tip lies on its -X side.
    for (const chevron of shapes.slice(2)) {
      const points = chevron.getPoints();
      const left = points.reduce((a, b) => (b.x < a.x ? b : a));
      expect(left.y).toBeCloseTo(1.04);
    }
    banner.dispose();
  });

  it("restores colours after selection and disposes its resources", () => {
    const banner = createBannerModel({ width: 3, height: 2, color: "#eab308" });
    const cloth = banner.group.children[0] as THREE.Mesh<
      THREE.BoxGeometry,
      THREE.MeshStandardMaterial
    >;
    const before = cloth.material.emissive.getHexString();
    banner.setSelected(true);
    expect(cloth.material.emissive.getHexString()).toBe("60a5fa");
    banner.setSelected(false);
    expect(cloth.material.emissive.getHexString()).toBe(before);
    const disposed = vi.fn();
    cloth.geometry.addEventListener("dispose", disposed);
    cloth.material.addEventListener("dispose", disposed);
    banner.dispose();
    expect(disposed).toHaveBeenCalledTimes(2);
  });
});
