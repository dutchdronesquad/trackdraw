import { describe, expect, it } from "vitest";
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
  Vector3,
} from "three";
import { raceObstacles } from "@/lib/track/race-obstacles";
import { createRace } from "@/lib/track/race-simulation";
import type { PolylineShape } from "@/lib/types";

const line: PolylineShape = {
  id: "test",
  kind: "polyline",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 0, y: 0, z: 0.7 },
    { x: 26, y: 0, z: 0.7 },
  ],
};
function setup() {
  const scene = new Scene();
  const root = new Group();
  root.userData.raceObstacle = "gate";
  root.position.set(13, 1, 0);
  scene.add(root);
  return { scene, root };
}

describe("race obstacle clearance", () => {
  it("rejects sight lines through obstacles but ignores surfaces behind the subject", () => {
    const { scene, root } = setup();
    root.add(new Mesh(new BoxGeometry(0.1, 2, 2)));
    const { obscured } = raceObstacles(scene);
    const eye = new Vector3(3, 1, 0);
    expect(obscured(eye, new Vector3(19, 1, 0))).toBe(true);
    expect(obscured(eye, new Vector3(11, 1, 0))).toBe(false);
    expect(obscured(eye, new Vector3(19, 5, 0))).toBe(false);
  });
  it("checks all batches of a subdivided wall and avoids hits outside it", () => {
    const { scene, root } = setup();
    root.add(new Mesh(new PlaneGeometry(16, 4, 16, 8).toNonIndexed()));
    const clear = raceObstacles(scene);
    for (const x of [5.1, 13, 20.9, 5.1]) {
      expect(clear(new Vector3(x, 1, 0.3))).toBeCloseTo(0.3);
      expect(clear.obscured(new Vector3(x, 1, -9), new Vector3(x, 1, 9))).toBe(
        true
      );
      expect(
        clear.obscured(new Vector3(x, 3.01, -9), new Vector3(x, 3.01, 9))
      ).toBe(false);
    }
  });
  it("keeps all four lines inside the rotated gate, then lets the pack spread out", () => {
    const { root, scene } = setup();
    root.rotation.y = Math.PI / 6;
    const posts = new InstancedMesh(
      new BoxGeometry(0.08, 2, 0.12),
      new MeshBasicMaterial(),
      2
    );
    posts.setMatrixAt(0, new Matrix4().makeTranslation(0, 0, -0.52));
    posts.setMatrixAt(1, new Matrix4().makeTranslation(0, 0, 0.52));
    root.add(posts);
    scene.add(new Mesh(new PlaneGeometry(100, 100)));
    const clearance = raceObstacles(scene);
    const race = createRace(line, 6)!;
    expect(race.prepare(clearance)).toBe(true);
    for (let i = 0; i < 4; i++) {
      for (let d = 11; d <= 15; d += 0.01) {
        const p = race.racerPoint(d, i);
        expect(clearance(p)).toBeGreaterThanOrEqual(0.21);
        if (Math.abs(p.x - 13) < 0.01) expect(Math.abs(p.z)).toBeLessThan(0.27);
      }
    }
    expect(Math.abs(race.racerPoint(20, 1).z)).toBeGreaterThan(0.4);
  });
  it("eases away from a low rung without changing the saved route", () => {
    const { scene, root } = setup();
    const rung = new Mesh(new BoxGeometry(0.1, 0.1, 2));
    rung.position.y = 0.2;
    root.add(rung);
    const race = createRace(line, 8)!;
    const original = race.point(13);
    const clearance = raceObstacles(scene);
    expect(race.prepare(clearance)).toBe(true);
    expect(race.point(13)).toEqual(original);
    for (let i = 0; i < 4; i++)
      expect(race.racerPoint(13, i).y).toBeLessThan(0.94);
  });
  it("ignores hidden click targets but blocks an impassable thin wall between samples", () => {
    const { scene, root } = setup();
    const wall = new Mesh(
      new PlaneGeometry(3, 3),
      new MeshBasicMaterial({ transparent: true, opacity: 0 })
    );
    wall.rotation.y = Math.PI / 2;
    wall.position.x = 0.073;
    root.add(wall);
    const race = createRace(line, 20)!;
    expect(race.prepare(raceObstacles(scene))).toBe(true);
    wall.material.opacity = 1;
    const clearance = raceObstacles(scene);
    expect(clearance(new Vector3(13.073, 1, 0))).toBeLessThan(1e-6);
    expect(race.prepare(clearance)).toBe(false);
  });
});
