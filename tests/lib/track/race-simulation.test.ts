import { describe, expect, it } from "vitest";
import type { PolylineShape, RoutePassage } from "@/lib/types";
import { createRace } from "@/lib/track/race-simulation";
import {
  frameRace,
  planRaceShots,
} from "@/components/canvas/preview3d/race-camera";
import {
  createLapTrace,
  createRacer,
} from "@/components/canvas/preview3d/race-model";
import { PerspectiveCamera, Mesh, Vector3 } from "three";

const line: PolylineShape = {
  kind: "polyline",
  id: "race",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 0, y: 0, z: 1 },
    { x: 12, y: 0, z: 1 },
  ],
};
describe("Race Simulation", () => {
  it("rejects incomplete or degenerate lines", () => {
    for (const points of [
      [],
      [line.points[0]],
      [line.points[0], line.points[0]],
      [line.points[0], { x: 1, y: NaN }],
    ])
      expect(createRace({ ...line, points }, 5)).toBeNull();
  });
  it("staggers starts, samples metres and never joins open ends", () => {
    const race = createRace(line, 5)!;
    expect(race.distanceAt(0, 1)).toBeNull();
    expect(race.distanceAt(0.42, 1)).toBe(0);
    expect(race.point(race.distanceAt(1, 0)!).x).toBeCloseTo(5);
    expect(race.distanceAt(race.duration(3), 0)).toBeNull();
    expect(race.distanceAt(race.duration(3), 2)).toBeCloseTo(12);
  });
  it("banks through a tight turn, recovers and wraps with a continuous pose", () => {
    const race = createRace(
      {
        ...line,
        closed: true,
        points: [
          { x: 0, y: 0 },
          { x: 20, y: 0 },
          { x: 20, y: 2 },
          { x: 0, y: 2 },
        ],
      },
      6
    )!;
    const samples = Array.from({ length: 201 }, (_, i) =>
      race.pose((i * race.length) / 200)
    );
    expect(Math.min(...samples.map((s) => s.up.y))).toBeLessThan(0.95);
    expect(Math.max(...samples.map((s) => s.up.y))).toBeGreaterThan(0.999);
    for (const axis of ["position", "forward", "up"] as const)
      expect(samples[0][axis].distanceTo(samples[200][axis])).toBeLessThan(
        0.001
      );
  });
  it("flies the authored dive and both ladder visits in order", () => {
    const base = { heading: 0, reverse: false, obstacleId: "ladder", pitch: 0 };
    const opening = (level: number): RoutePassage => ({
      ...base,
      mode: "opening",
      level,
      aboveSill: 0.5,
    });
    const race = createRace(
      {
        ...line,
        points: [
          { x: 0, y: 0, z: 6 },
          {
            x: 4,
            y: 0,
            z: 4,
            passage: {
              ...base,
              obstacleId: "dive",
              pitch: -Math.PI / 2,
              mode: "through",
              clearance: 0,
            },
          },
          { x: 6, y: 0, z: 1 },
          { x: 10, y: 0, z: 0.7, passage: opening(0) },
          { x: 14, y: 1, z: 2 },
          { x: 10, y: 0, z: 2.7, passage: opening(1) },
          { x: 6, y: 1, z: 2.7 },
        ],
      },
      4
    )!;
    const samples = Array.from({ length: 1501 }, (_, i) =>
      race.point((i * race.length) / 1500)
    );
    let index = 0;
    for (const target of [
      new Vector3(4, 4.3, 0),
      new Vector3(10, 1, 0),
      new Vector3(10, 3, 0),
    ]) {
      index = samples.findIndex(
        (p, i) => i > index && p.distanceTo(target) < 0.035
      );
      expect(index).toBeGreaterThan(0);
      if (target.x === 4)
        expect(race.pose((index * race.length) / 1500).forward.y).toBeLessThan(
          -0.9
        );
    }
  });
  it("leans into the turn and keeps the chase camera behind the drone", () => {
    const race = createRace(
      {
        ...line,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 8 },
          { x: 8, y: 8 },
        ],
      },
      5
    )!;
    const pose = race.pose(race.length / 2);
    expect(pose.up.x).toBeGreaterThan(0);
    expect(pose.up.z).toBeLessThan(0);
    const camera = new PerspectiveCamera();
    frameRace(camera, race, race.duration(1) / 2, 1, null);
    expect(
      camera.position.clone().sub(pose.position).dot(pose.forward)
    ).toBeLessThan(0);
  });
  it("reproduces cinematic cuts, framing and the line reveal after seeking", () => {
    const race = createRace(
      {
        ...line,
        closed: true,
        points: [...line.points, { x: 10, y: 12, z: 4 }, { x: 0, y: 12, z: 2 }],
      },
      6
    )!;
    const shots = planRaceShots(race);
    const trace = createLapTrace(race, false);
    const camera = new PerspectiveCamera(55, 9 / 16);
    const frame = (fraction: number, count = 3) => {
      trace.draw(
        frameRace(camera, race, race.duration(count) * fraction, count, shots)
      );
      camera.updateMatrixWorld();
      return camera.matrixWorld.toArray();
    };
    const pack = frame(0.3);
    expect(frame(0.3, 1)).not.toEqual(pack);
    frame(0.55);
    const focus = race
      .point(race.length * 0.55)
      .lerp(race.point(race.distanceAt(0.55 * race.duration(3), 2)!), 0.4);
    expect(camera.position.distanceTo(focus)).toBeCloseTo(
      Math.hypot(shots.side.length(), 1.25)
    );
    frame(0.98);
    expect(trace.mesh.geometry.drawRange.count).toBe(
      trace.mesh.geometry.index?.count
    );
    for (let i = 0; i < 32; i++) {
      const point = race.point((race.length * i) / 32).project(camera);
      expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(1);
    }
    expect(frame(0.3)).toEqual(pack);
    expect(trace.mesh.visible).toBe(false);
    expect(trace.mesh.geometry.drawRange.count).toBe(0);
    trace.dispose();
  });
  it("recreates identical poses and trails after a seek or restart", () => {
    const race = createRace(line, 5)!;
    const racer = createRacer("#ff7625", false);
    const [drone, trail] = racer.group.children as Mesh[];
    const camera = new PerspectiveCamera();
    function frame(seconds: number) {
      racer.draw(race, race.distanceAt(seconds, 0), true, camera);
      racer.group.updateMatrixWorld(true);
      return [
        drone.matrixWorld.toArray(),
        drone.position.toArray(),
        drone.quaternion.toArray(),
        Array.from(trail.geometry.attributes.position.array),
      ];
    }
    const first = frame(1);
    frame(2);
    frame(0);
    expect(trail.visible).toBe(false);
    expect(frame(1)).toEqual(first);
    racer.draw(race, 2, false, camera);
    expect(trail.visible).toBe(false);
    racer.dispose();
  });
});
