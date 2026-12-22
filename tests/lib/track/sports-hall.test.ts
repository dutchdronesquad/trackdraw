// @vitest-environment happy-dom
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSportsHall } from "@/lib/track/sports-hall";
import {
  createDefaultDesign,
  parseDesign,
  serializeDesign,
  serializeDesignForShare,
} from "@/lib/track/design";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { saveProject, loadProject } from "@/lib/projects";
import { attachScenery } from "@/lib/track/scenery";

afterEach(() => vi.restoreAllMocks());

function mockFloor() {
  const strokes = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    scale: vi.fn(),
    fillRect: vi.fn(),
    translate: vi.fn(),
    strokeRect: strokes,
    createRadialGradient: () => ({ addColorStop: vi.fn() }),
    save: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    rotate: vi.fn(),
    restore: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  return strokes;
}

describe("Sports hall", () => {
  it.each([
    { width: 4.2, height: 8, ceilingHeight: 2.8 },
    { width: 22.3, height: 15.4, ceilingHeight: 5.5 },
    { width: 60, height: 40, ceilingHeight: 9 },
  ])(
    "preserves measured $width × $height rooms across storage, sharing and rendering",
    (size) => {
      const design = createDefaultDesign();
      const field = { ...design.field, ...size };
      design.field = field;
      saveProject(design);
      expect(loadProject(design.id)?.field).toEqual(field);
      expect(
        parseDesign(JSON.parse(JSON.stringify(serializeDesign(design))))?.field
      ).toEqual(field);
      expect(serializeDesignForShare(design).field).toEqual(field);
      expect(publicTeamSnapshot(design, "room").field).toEqual(field);
      const strokes = mockFloor();
      const { width, height, ceilingHeight } = size;
      for (const quality of ["low", "full"] as const) {
        const hall = createSportsHall(field, quality);
        hall.group.updateMatrixWorld();
        expect(hall.group.getObjectByName("Bleachers")).toBeUndefined();
        const floor = hall.group.getObjectByName(
          "court-markings"
        ) as THREE.Mesh<THREE.PlaneGeometry>;
        expect(floor.geometry.parameters).toMatchObject({ width, height });
        const [roof, near, left, far, right] = hall.group.children.filter(
          (o) => o instanceof THREE.InstancedMesh
        );
        const bounds = (mesh: THREE.Object3D) =>
          new THREE.Box3().setFromObject(mesh);
        expect(bounds(near).max.z).toBeCloseTo(0);
        expect(bounds(left).max.x).toBeCloseTo(0);
        expect(bounds(far).min.z).toBeCloseTo(height);
        expect(bounds(right).min.x).toBeCloseTo(width);
        expect(bounds(roof).min.y).toBeCloseTo(ceilingHeight);
        hall.updateCamera(
          new THREE.Vector3(width / 2, ceilingHeight + 1, height / 2)
        );
        expect(roof.visible).toBe(false);
        hall.updateCamera(new THREE.Vector3(-0.1, 1, height / 2));
        expect(left.visible).toBe(false);
        expect(right.visible).toBe(true);
        hall.dispose();
      }
      const [, , courtWidth, courtLength] = strokes.mock.calls[0];
      expect(courtWidth).toBeGreaterThan(0);
      expect(courtWidth).toBeLessThan(width);
      expect(courtLength).toBeGreaterThan(0);
      expect(courtLength).toBeLessThan(height);
    }
  );

  it("rejects invalid field dimensions", () => {
    const design = serializeDesign(createDefaultDesign());
    const field = { ...design.field };
    for (const size of [0, -5, Infinity, NaN, "10"]) {
      expect(
        parseDesign({ ...design, field: { ...field, width: size } })
      ).toBeNull();
      expect(
        parseDesign({ ...design, field: { ...field, height: size } })
      ).toBeNull();
    }
  });

  it.each([
    { width: 6, height: 4, ceilingHeight: 1.5 },
    { width: 12, height: 8, ceilingHeight: 3 },
    { width: 60, height: 40, ceilingHeight: 9 },
  ])(
    "keeps structures outside the $width m course and cuts away only obstructing sides",
    (field) => {
      mockFloor();
      const hall = createSportsHall(Object.freeze(field), "full");
      const { width, height, ceilingHeight } = field;
      hall.group.updateMatrixWorld();
      const structures = hall.group.children.filter(
        (o) => o instanceof THREE.InstancedMesh
      );
      const [roof, near, left, far, right] = structures;
      expect(structures).toHaveLength(5);
      const inside = new THREE.Box3(
        new THREE.Vector3(0.001, 0, 0.001),
        new THREE.Vector3(width - 0.001, ceilingHeight - 0.001, height - 0.001)
      );
      for (const mesh of structures)
        expect(new THREE.Box3().setFromObject(mesh).intersectsBox(inside)).toBe(
          false
        );
      const camera = new THREE.Vector3(width / 2, ceilingHeight, height / 2);
      hall.updateCamera(camera);
      expect(roof.visible).toBe(false);
      camera.y -= Math.min(1, ceilingHeight / 4) / 2;
      hall.updateCamera(camera);
      expect(roof.material.opacity).toBeCloseTo(0.5);
      hall.updateCamera(camera.set(-4, 1, -6));
      expect([roof, near, left, far, right].map((o) => o.visible)).toEqual([
        false,
        false,
        false,
        true,
        true,
      ]);
      hall.updateCamera(camera.set(width / 2, 1, height / 2));
      expect(
        structures.every((o) => o.visible && o.material.opacity === 1)
      ).toBe(true);
      hall.dispose();
    }
  );

  it.each(["full", "low"] as const)(
    "replaces the court markings with the planning grid and restores them on %s",
    (quality) => {
      const strokes = mockFloor();
      const scene = new THREE.Scene();
      const hall = attachScenery(
        scene,
        { width: 60, height: 40 },
        quality,
        true
      );
      const roof = scene.getObjectByName("Trusses");
      const lines = scene.getObjectByName("court-markings") as THREE.Mesh<
        THREE.PlaneGeometry,
        THREE.MeshLambertMaterial
      >;
      const dispose = vi.spyOn(lines.material.map!, "dispose");
      expect(strokes).toHaveBeenCalled();
      strokes.mockClear();
      hall.setGridProgress(0.25, 0.5);
      const grid = scene.getObjectByName("outdoor-planning-grid") as THREE.Mesh<
        THREE.PlaneGeometry,
        THREE.ShaderMaterial
      >;
      expect(lines.material.opacity).toBeCloseTo(0.5);
      expect(grid.material.uniforms.opacity.value).toBe(0);
      for (const progress of [0.5, 0.75, 1, 0.75, 0.5]) {
        hall.setGridProgress(progress, 0.5);
        expect(lines.visible).toBe(false);
        expect(grid.material.uniforms.opacity.value).toBeCloseTo(
          2 * progress - 1
        );
        expect(scene.getObjectByName("outdoor-planning-grid")).toBe(grid);
      }
      hall.setGridProgress(0);
      expect(lines.visible).toBe(true);
      expect(lines.material.opacity).toBe(1);
      expect(strokes).not.toHaveBeenCalled();
      expect(scene.getObjectByName("outdoor-planning-grid")).toBeUndefined();
      expect(scene.getObjectByName("Trusses")).toBe(roof);
      hall.dispose();
      expect(dispose).toHaveBeenCalledOnce();
    }
  );

  it("renders a mirror pass only inside and releases the render target", () => {
    mockFloor();
    const hall = createSportsHall(
      { width: 60, height: 40, ceilingHeight: 9 },
      "full"
    );
    const mirror = hall.group.getObjectByProperty(
      "isReflector",
      true
    ) as Reflector;
    const dispose = vi.spyOn(mirror.getRenderTarget(), "dispose");
    hall.updateCamera(new THREE.Vector3(30, 14, 20));
    expect(mirror.visible).toBe(false);
    hall.updateCamera(new THREE.Vector3(30, 1, 20));
    expect(mirror.visible).toBe(true);
    hall.dispose();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("skips mobile shadows and releases the floor, instances and scene hooks", () => {
    mockFloor();
    const scene = new THREE.Scene();
    const before = scene.onBeforeRender;
    const scenery = attachScenery(
      scene,
      { width: 12, height: 8 },
      "low",
      true,
      true
    );
    const grid = scene.getObjectByName(
      "outdoor-planning-grid"
    ) as THREE.Mesh<THREE.PlaneGeometry>;
    expect(grid.geometry.parameters).toMatchObject({ width: 12, height: 8 });
    const group = scene.getObjectByName("Trusses")!.parent!;
    const roof = group.getObjectByName("Trusses") as THREE.InstancedMesh;
    const floor = group.children.find(
      (o) =>
        o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry
    ) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
    expect(group.children.some((o) => o.castShadow)).toBe(false);
    expect(group.getObjectByProperty("isReflector", true)).toBeUndefined();
    expect(floor.receiveShadow).toBe(false);
    const mapDispose = vi.spyOn(floor.material.map!, "dispose");
    const instanceDispose = vi.spyOn(roof, "dispose");
    scenery.dispose();
    expect(mapDispose).toHaveBeenCalledOnce();
    expect(instanceDispose).toHaveBeenCalledOnce();
    expect(scene.children).toHaveLength(0);
    expect(scene.onBeforeRender).toBe(before);
    expect(scene.background).toBeNull();
    expect(scene.fog).toBeNull();
  });
});
