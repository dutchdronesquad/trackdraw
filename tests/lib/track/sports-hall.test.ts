// @vitest-environment happy-dom
import { paintInfield } from "@/lib/track/velodrome";
import { wallSegments } from "@/lib/track/alkmaar-shell";
import { bankPoint, alkmaarStarter, alkmaarField } from "@/lib/track/alkmaar";

import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSportsHall } from "@/lib/track/sports-hall";
import {
  createDefaultDesign,
  normalizeDesign,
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
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    roundRect: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
    setLineDash: vi.fn(),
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
    "preserves measured $width × $height courts across storage, sharing and rendering",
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
        expect(
          hall.group.getObjectsByProperty("name", "Bleachers")
        ).toHaveLength(2);
        expect(hall.group.position.toArray()).toEqual([
          width / 2,
          0,
          height / 2,
        ]);
        expect(strokes.mock.calls[0]).toEqual([
          -width / 2,
          -height / 2,
          width,
          height,
        ]);
        const interior = new THREE.Box3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(width, ceilingHeight - 0.001, height)
        );
        for (const mesh of hall.group.children) {
          if (mesh instanceof THREE.InstancedMesh)
            expect(
              new THREE.Box3().setFromObject(mesh).intersectsBox(interior)
            ).toBe(false);
        }
        hall.dispose();
        strokes.mockClear();
      }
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
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(width, ceilingHeight - 0.001, height)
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
        "hall"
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

  it("paints the Sportpaleis plan on the switchable markings layer", () => {
    const strokes = mockFloor();
    const ctx = document.createElement("canvas").getContext("2d")!;
    paintInfield(ctx);
    expect(strokes).not.toHaveBeenCalled();
    paintInfield(ctx, true);
    expect(strokes).toHaveBeenCalledWith(-23, -21, 46, 42);
    expect(ctx.rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(strokes.mock.calls.filter(([, , w]) => w === 40)).toHaveLength(2);
    expect(strokes.mock.calls.filter(([, , w]) => w === 10.97)).toHaveLength(3);
    for (const x of [-21, 3]) {
      for (const y of [-16.5, 7.5]) {
        expect(strokes).toHaveBeenCalledWith(x, y, 18, 9);
      }
    }
  });

  it("keeps the measuring line at 250 m and the editable lap above both banks", () => {
    let length = 0;
    for (let i = 0; i < 1000; i++) {
      const a = bankPoint(i / 4, 0.2),
        b = bankPoint((i + 1) / 4, 0.2);
      length += Math.hypot(a.x - b.x, a.y - b.y);
    }
    expect(length).toBeCloseTo(250, 2);
    const d = normalizeDesign(alkmaarStarter(createDefaultDesign()));
    const lap = d.shapeById[d.shapeOrder[0]];
    if (lap.kind !== "polyline") throw new Error("Missing lap");
    expect(lap.closed).toBe(true);
    expect(lap.points).toHaveLength(40);
    lap.points.forEach((p, i) => {
      const edge = bankPoint(i * 6.25, 3.5);
      expect(p.z).toBeGreaterThan(edge.z + 1.5);
      expect(p.x).toBeCloseTo(edge.x + d.field.width / 2);
      expect(p.y).toBeCloseTo(edge.y + d.field.height / 2);
    });
    expect(lap.points[10].z).toBeGreaterThan(lap.points[0].z! + 1.5);
  });
  it.each(["full", "low"] as const)(
    "cuts the netting away with the roof and clears the cycling line in %s",
    (quality) => {
      mockFloor();
      const hall = createSportsHall(alkmaarField, quality, "alkmaar");
      const mesh = hall.group.getObjectByName("Infield netting") as THREE.Mesh<
        THREE.BufferGeometry,
        THREE.MeshBasicMaterial
      >;
      const points = mesh.geometry.getAttribute("position");
      for (let i = 0; i < points.count; i++) {
        const dx = Math.max(0, Math.abs(points.getX(i)) - 23);
        expect(Math.hypot(dx, points.getZ(i))).toBeLessThan(24);
      }
      // Rays from the court must hit the pillar screens before the outer nets.
      for (const side of [-1, 1]) {
        for (const z of [-20, -10, 0, 10, 20]) {
          const ray = new THREE.Raycaster(
            new THREE.Vector3(0, 3, z),
            new THREE.Vector3(side, 0, 0),
            0,
            25
          );
          const hit = ray.intersectObject(mesh)[0];
          expect(Math.abs(hit.distance - 24)).toBeLessThan(0.1);
        }
      }
      hall.updateCamera(new THREE.Vector3(23, 2, 21));
      expect(mesh.material.opacity).toBeGreaterThan(0);
      hall.updateCamera(new THREE.Vector3(23, 27, 21));
      expect(mesh.material.opacity).toBe(0);
      const release = vi.spyOn(mesh.material.map!, "dispose");
      hall.dispose();
      expect(release).toHaveBeenCalledOnce();
    }
  );
  it("preserves real-world scale and keeps net visibility on camera changes", () => {
    mockFloor();
    const hall = createSportsHall({ width: 69, height: 21 }, "low", "alkmaar");
    expect(hall.group.scale.toArray()).toEqual([1, 1, 1]);
    const roof = hall.group.getObjectByName("Trusses")!;
    const net = hall.group.getObjectByName("Infield netting") as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshBasicMaterial
    >;
    const edging = hall.group.getObjectByName("Net edging")!;
    const outside = hall.group.getObjectByName("Raised concourse")!;
    expect(outside.position.y).toBeCloseTo(2.205);
    expect(outside.position.y).toBeCloseTo(bankPoint(0, 7.23).z);
    hall.setNetProgress?.(0);
    hall.updateCamera(new THREE.Vector3(34.5, 11, 10.5));
    expect(roof.visible).toBe(false);
    hall.updateCamera(new THREE.Vector3(34.5, 3, 10.5));
    expect(roof.visible).toBe(true);
    expect(net.visible || edging.visible).toBe(false);
    hall.setNetProgress?.(0.5);
    expect(net.material.opacity).toBeCloseTo(0.3);
    expect(net.visible && edging.visible).toBe(true);
    hall.dispose();
  });
  it.each(["full", "low"] as const)(
    "raises the concourse to the level of each exit in %s",
    (quality) => {
      mockFloor();
      const hall = createSportsHall(alkmaarField, quality, "alkmaar");
      const floor = hall.group.getObjectByName("Raised concourse")!;
      floor.updateMatrixWorld();
      function heightAt(x: number, z: number) {
        const ray = new THREE.Raycaster(
          new THREE.Vector3(x, 10, z),
          new THREE.Vector3(0, -1, 0)
        );
        return ray.intersectObject(floor)[0].point.y;
      }
      expect(heightAt(0, 32.5)).toBeCloseTo(2.205);
      for (const side of [-1, 1]) expect(heightAt(side * 56, 0)).toBeCloseTo(5);
      for (const wall of wallSegments.filter((w) => !w.stands)) {
        const sample = (offset: number) =>
          heightAt(
            wall.centerX +
              Math.cos(wall.yaw) * offset +
              Math.sin(wall.yaw) * 0.86,
            wall.centerZ -
              Math.sin(wall.yaw) * offset +
              Math.cos(wall.yaw) * 0.86
          );
        const exits = [
          sample(-wall.length * 0.33),
          sample(wall.length * 0.33),
        ].sort((a, b) => a - b);
        expect(exits[1]).toBeCloseTo(5);
        if (Math.abs(wall.centerX) < 42) {
          expect(exits[0]).toBeCloseTo(2.205);
          expect(sample(0)).toBeGreaterThan(exits[0]);
          expect(sample(0)).toBeLessThan(exits[1]);
        } else expect(exits[0]).toBeCloseTo(5);
      }
      hall.dispose();
    }
  );
  it("keeps all ten walls outside the bank and cuts away at the local roof height", () => {
    mockFloor();
    const hall = createSportsHall(alkmaarField, "low", "alkmaar");
    const roof = hall.group.getObjectByName("Trusses")!;
    expect(wallSegments).toHaveLength(10);
    for (let i = 0; i < 500; i++) {
      const p = bankPoint(i / 2, 7.23);
      expect(
        Math.min(...wallSegments.map((w) => w.clearance(p.x, p.y)))
      ).toBeGreaterThan(0);
    }
    hall.updateCamera(new THREE.Vector3(23, 9.5, 21));
    expect(roof.visible).toBe(true);
    hall.updateCamera(new THREE.Vector3(23, 9.5, 49));
    expect(roof.visible).toBe(false);
    hall.updateCamera(new THREE.Vector3(75, 3, 44));
    expect(roof.visible).toBe(false);
    hall.updateCamera(new THREE.Vector3(75, 3, 21));
    expect(roof.visible).toBe(true);
    hall.dispose();
  });
  it("drapes the planning grid over the bank and releases it on toggle", () => {
    mockFloor();
    const scene = new THREE.Scene();
    const s = attachScenery(scene, alkmaarField, "low", "alkmaar", true);
    const bank = scene.getObjectByName("Sportpaleis Alkmaar") as THREE.Mesh;
    const grid = scene.getObjectByName("outdoor-planning-grid") as THREE.Mesh;
    expect((bank.children[0] as THREE.Mesh).material).toBe(grid.material);
    s.setGridProgress(0);
    expect(bank.children).toHaveLength(0);
    s.dispose();
    expect(scene.children).toHaveLength(0);
  });
  it("skips mobile shadows and releases the floor, instances and scene hooks", () => {
    mockFloor();
    const scene = new THREE.Scene();
    const before = scene.onBeforeRender;
    const scenery = attachScenery(
      scene,
      { width: 12, height: 8 },
      "low",
      "hall",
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
