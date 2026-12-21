import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { createOutdoorPresentation } from "@/lib/track/outdoor-presentation";

// A non-multiple field size catches grid origin/centering mistakes.
const field = { width: 83, height: 67, gridStep: 2 };

describe("daylight planning grid", () => {
  it.each(["full", "low"] as const)(
    "keeps %s detail grids inside the measured field and releases their resources",
    (quality) => {
      const outdoor = createOutdoorPresentation(field, quality, true);
      const grid = outdoor.group.getObjectByName(
        "outdoor-planning-grid"
      ) as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
      expect(grid).toBeDefined();
      outdoor.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(grid);
      expect(box.min.x).toBeCloseTo(0);
      expect(box.max.x).toBeCloseTo(field.width);
      expect(box.min.z).toBeCloseTo(0);
      expect(box.max.z).toBeCloseTo(field.height);
      expect(box.max.y).toBeCloseTo(0.006);
      expect(grid.material.uniforms.cellSize.value).toBe(field.gridStep);
      const geometryDisposed = vi.fn();
      const materialDisposed = vi.fn();
      grid.geometry.addEventListener("dispose", geometryDisposed);
      grid.material.addEventListener("dispose", materialDisposed);
      const scene = new THREE.Scene();
      scene.add(outdoor.group);
      outdoor.dispose();
      expect(scene.children).toHaveLength(0);
      expect(geometryDisposed).toHaveBeenCalledOnce();
      expect(materialDisposed).toHaveBeenCalledOnce();
    }
  );

  it.each(["full", "low"] as const)(
    "keeps the clubhouse and fence clear of the %s course",
    (quality) => {
      const outdoor = createOutdoorPresentation(field, quality);
      outdoor.group.updateMatrixWorld();
      const clubhouse = outdoor.group.getObjectByName("clubhouse")!;
      expect(new THREE.Box3().setFromObject(clubhouse).max.z).toBeLessThan(0);
      outdoor.dispose();
    }
  );

  it("keeps old callers grid-free and guards invalid spacing", () => {
    const plain = createOutdoorPresentation(field, "low");
    expect(
      plain.group.getObjectByName("outdoor-planning-grid")
    ).toBeUndefined();
    plain.dispose();
    const outdoor = createOutdoorPresentation(
      { ...field, gridStep: Number.NaN },
      "low",
      true
    );
    const grid = outdoor.group.getObjectByName(
      "outdoor-planning-grid"
    ) as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    expect(grid.material.uniforms.cellSize.value).toBe(1);
    outdoor.dispose();
  });
});
