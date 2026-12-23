import { describe, expect, it } from "vitest";
import {
  BoxGeometry,
  PerspectiveCamera,
  Group,
  Mesh,
  Scene,
  Vector3,
} from "three";
import { createRace } from "@/lib/track/race-simulation";
import { raceObstacles } from "@/lib/track/race-obstacles";
import { startPads, padPitch } from "@/lib/track/start-pads";
import { startPadMesh } from "@/lib/export/flythrough/startfinish";
import {
  directCamera,
  planRaceShots,
  gridDistance,
} from "@/components/canvas/preview3d/race-director";
import type { PolylineShape, StartFinishShape } from "@/lib/types";
import { createPresentationCourse } from "../../fixtures/presentation-course";

const pad: StartFinishShape = {
  kind: "startfinish",
  width: 3,
  x: 10,
  y: 2,
  rotation: 270,
  id: "pads",
};
const route: PolylineShape = {
  kind: "polyline",
  x: 0,
  y: 0,
  id: "route",
  rotation: 0,
  points: [
    { x: 0, y: 2 },
    { x: -20, y: 2 },
  ],
  leadIn: {
    padsId: pad.id,
    points: [
      { x: 10, y: 2 },
      { x: 5, y: 2, z: 1 },
      { x: 0, y: 2 },
    ],
  },
};
function setup() {
  const scene = new Scene();
  const root = new Group();
  root.userData = { raceObstacle: "startfinish", startPadId: pad.id };
  root.add(startPadMesh(pad));
  scene.add(root);
  return scene;
}
describe("launch from the grid", () => {
  it("carries camera speed through the first gate after launch", () => {
    const race = createRace(route, 10, [pad])!;
    expect(race.prepare(raceObstacles(setup()))).toBe(true);
    expect(race.takeoff).toBeTruthy();
    const plan = planRaceShots(race);
    const camera = new PerspectiveCamera(46, 16 / 9);
    const frame = (t: number) => {
      directCamera(camera, race, t, 4, plan);
      return camera.position.clone();
    };
    const before = frame(-1 / 60);
    const gate = frame(0);
    const after = frame(1 / 60);
    const incoming = gate.clone().sub(before);
    const outgoing = after.sub(gate);
    expect(incoming.length()).toBeGreaterThan(0.05);
    expect(incoming.distanceTo(outgoing)).toBeLessThan(0.04);
  });
  it("aligns with the rotating inclined decks and joins each pilot's lane continuously", () => {
    const race = createRace(route, 10, [pad])!;
    const scene = setup();
    expect(race.prepare(raceObstacles(scene))).toBe(true);
    const flight = race.takeoff!;
    const { slots, normal, heading } = startPads(pad);
    const used = new Set<number>();
    for (let i = 0; i < 4; i++) {
      const d = gridDistance(race, -flight.duration - 1, i, 4)!;
      const pose = race.pose(d, i);
      expect(pose.forward.dot(heading)).toBeCloseTo(1);
      expect(pose.forward.y).toBeCloseTo(-Math.sin(padPitch));
      expect(pose.up.dot(normal)).toBeCloseTo(1);
      const contact = pose.position.clone().addScaledVector(normal, -0.035);
      const deck = slots.findIndex((s) => s.distanceTo(contact) < 0.001);
      expect(deck).toBeGreaterThanOrEqual(0);
      used.add(deck);
      const arrival = race.startGap * i;
      const a = race.pose(gridDistance(race, arrival - 0.00001, i, 4)!, i);
      const b = race.pose(gridDistance(race, arrival + 0.00001, i, 4)!, i);
      expect(a.position.distanceTo(b.position)).toBeLessThan(0.001);
      expect(a.forward.dot(b.forward)).toBeGreaterThan(0.999);
      expect(a.up.dot(b.up)).toBeGreaterThan(0.999);
    }
    expect(used.size).toBe(4);
    expect(flight.point(-flight.distance * 0.5, 0).y).toBeGreaterThan(1);
    expect(gridDistance(race, 0, 0, 1)).toBe(0);
    expect(flight.distanceAt(race.duration, 0, 4)).toBeNull();
  });
  it("skips a detached or obstructed approach without moving the lap", () => {
    const scene = setup();
    const wall = new Mesh(new BoxGeometry(0.1, 6, 6));
    wall.position.set(6, 1, 2);
    wall.userData.raceObstacle = "barrier";
    scene.add(wall);
    for (const line of [route, { ...route, leadIn: null }]) {
      const race = createRace(line, 10, [pad])!;
      expect(race.prepare(raceObstacles(scene))).toBe(true);
      expect(race.takeoff).toBeNull();
      expect(race.point(0).distanceTo(new Vector3(0, 0.3, 2))).toBeLessThan(
        0.001
      );
    }
  });
  it("holds the nose toward the track on a vertical launch and preserves the lap seam", () => {
    const shapes = Object.values(createPresentationCourse().shapeById);
    const race = createRace(
      shapes.find((s) => s.kind === "polyline")!,
      15,
      shapes
    )!;
    expect(race.prepare(raceObstacles(new Scene()))).toBe(true);
    const flight = race.takeoff!;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= 20; j++) {
        const pose = race.pose((-flight.distance * j) / 20, i);
        expect(Math.abs(pose.forward.y)).toBeLessThan(0.55);
      }
      expect(
        race.pose(0, i).forward.dot(race.pose(race.length, i).forward)
      ).toBeGreaterThan(0.999);
    }
  });
});
