import {
  gridDistance,
  planRaceShots,
  raceIntroSeconds,
} from "@/components/canvas/preview3d/race-director";
import { createPresentationCourse } from "../../fixtures/presentation-course";
import { describe, expect, it, vi } from "vitest";
import type { PolylineShape, RoutePassage } from "@/lib/types";
import { intersectsFlight } from "@/lib/track/race-pilots";
import { createRace, raceLineLength } from "@/lib/track/race-simulation";
import { frameRace } from "@/components/canvas/preview3d/race-camera";
import { createRacer } from "@/components/canvas/preview3d/race-model";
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
  it("lists the same lap length as the player without planning each pilot", () => {
    for (const closed of [false, true]) {
      const route = {
        ...line,
        closed,
        points: [...line.points, { x: 10, y: 15, z: 4 }],
      };
      expect(raceLineLength(route)).toEqual(createRace(route, 10)?.length);
    }
    expect(
      raceLineLength({ ...line, points: [line.points[0], line.points[0]] })
    ).toBeNull();
    expect(
      raceLineLength({ ...line, points: [...line.points, { x: NaN, y: 0 }] })
    ).toBeNull();
  });
  it("staggers starts, samples metres and never joins open ends", () => {
    const race = createRace(line, 5)!;
    expect(race.distanceAt(0, 1)).toBeNull();
    expect(race.distanceAt(race.startGap, 1)).toBe(0);
    expect(race.point(race.distanceAt(1, 0, 1)!).x).toBeCloseTo(5);
    const finish = [0, 1, 2, 3]
      .map((i) => race.distanceAt(race.duration, i))
      .filter((d) => d !== null);
    expect(finish.length).toBeGreaterThan(0);
    for (const d of finish) expect(d).toBeCloseTo(12);
    expect(race.distanceAt(race.duration + 0.01, 2)).toBeNull();
  });
  it("detects mid-step crossings but permits a separated overflight", () => {
    const a = new Vector3(-1, 0, 0),
      b = new Vector3(1, 0, 0);
    const cross = (height: number) =>
      intersectsFlight(
        a,
        new Vector3(0, height, -1),
        b,
        new Vector3(0, height, 1),
        0.42
      );
    expect(cross(0)).toBe(true);
    expect(cross(0.6)).toBe(false);
  });
  it("waits behind a rival in a narrow tunnel and attacks sooner when the exit is clear", () => {
    const track = { ...line, points: [line.points[0], { x: 48, y: 0, z: 1 }] };
    const run = (width: number) =>
      createRace(track, 10, [
        {
          id: "gate",
          kind: "tunnel",
          rotation: 0,
          x: 12,
          y: 0,
          width,
          length: 24,
          height: 1,
        },
      ])!;
    const narrow = run(0.6);
    expect(narrow.passes(0)[0].distance).toBeGreaterThan(24);
    expect(run(2).passes(0)[0].distance).toBeLessThan(12);
    for (let i = 20; i < 450; i++) {
      const positions = [0, 1, 2, 3].map((n) =>
        narrow.racerPoint(narrow.distanceAt(i / 100, n)!, n)
      );
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 2],
        [0, 3],
        [1, 3],
        [2, 3],
      ])
        expect(positions[a].distanceTo(positions[b])).toBeGreaterThanOrEqual(
          0.42
        );
    }
  });
  it("frames the course, stages pilots and joins the first shot without a cut", () => {
    const design = createPresentationCourse();
    const shapes = Object.values(design.shapeById);
    const route = shapes.find((s) => s.kind === "polyline")!;
    const race = createRace(route, 15, shapes)!;
    const plan = planRaceShots(race, design.field);
    for (const aspect of [16 / 9, 9 / 16]) {
      const camera = new PerspectiveCamera(46, aspect);
      const frame = (time: number) => {
        frameRace(camera, race, time, 4, plan);
        camera.updateMatrixWorld();
        return camera.position.clone();
      };
      const wide = frame(-raceIntroSeconds);
      for (let i = 0; i < 100; i++) {
        const p = race.point((i * race.length) / 100).project(camera);
        expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(0.95);
      }
      const close = frame(0);
      // Allow room for all four pilots, including their first acceleration.
      const distance = close.distanceTo(race.point(0));
      expect(distance).toBeGreaterThan(3.5);
      expect(distance).toBeLessThan(aspect < 1 ? 7 : 5);
      expect(frame(-0.0001).distanceTo(close)).toBeLessThan(0.01);
      expect(frame(0.0001).distanceTo(close)).toBeLessThan(0.01);
      expect(frame(-raceIntroSeconds)).toEqual(wide);
    }
    for (const i of [0, 1, 2, 3]) expect(gridDistance(race, -1, i, 4)).toBe(0);
    expect(gridDistance(race, 1, 1, 4)).toBe(race.distanceAt(1, 1, 4));
    const narrow = createRace(line, 5)!;
    expect(gridDistance(narrow, -1, 1, 4)).toBeNull();
  });
  it("recognizes the actual dive and ladder on a rotated presentation track", () => {
    const design = createPresentationCourse();
    const shapes = Object.values(design.shapeById);
    const route = shapes.find((s) => s.kind === "polyline")!;
    const race = createRace(route, 15, shapes)!;
    const { shots } = planRaceShots(race, design.field)(0, 4);
    expect(shots.flatMap((s) => (s.feature ? [s.feature.kind] : []))).toEqual([
      "ladder",
      "divegate",
    ]);
    expect(shots.filter((s) => s.aerialFocus)).toHaveLength(1);
    expect(shots.find((s) => s.aerialFocus)?.feature).toBeUndefined();
    expect(shots.every((s) => s.end - s.start >= 1.2)).toBe(true);
    expect(shots[0].start).toBe(0);
    expect(shots.at(-1)?.end).toBeCloseTo(race.duration);
  });
  it("keeps the ladder in view without whipping around on a reversal", () => {
    const design = createPresentationCourse();
    const shapes = Object.values(design.shapeById);
    const race = createRace(
      shapes.find((s) => s.kind === "polyline")!,
      10,
      shapes
    )!;
    const plan = planRaceShots(race, design.field);
    const ladder = plan(0, 4).shots.find((s) => s.name === "ladder")!;
    const camera = new PerspectiveCamera(46, 16 / 9);
    frameRace(camera, race, ladder.start, 4, plan);
    let pan = 0;
    for (let t = ladder.start + 1 / 60; t < ladder.end; t += 1 / 60) {
      const previous = camera.quaternion.clone();
      frameRace(camera, race, t, 4, plan);
      pan = Math.max(pan, previous.angleTo(camera.quaternion));
    }
    expect(pan).toBeLessThan(Math.PI / 90);
  });
  it("holds a steep, stable view across a bend without rotating with the pilots", () => {
    const race = createRace(
      {
        ...line,
        closed: true,
        points: [...line.points, { x: 12, y: 14, z: 1 }, { x: 0, y: 14, z: 1 }],
      },
      6
    )!;
    const plan = planRaceShots(race);
    const shot = plan(0, 4).shots.find((s) => s.aerialFocus)!;
    const camera = new PerspectiveCamera(46, 16 / 9);
    const heading = (t: number) => {
      frameRace(camera, race, t, 4, plan);
      return camera.getWorldDirection(new Vector3());
    };
    // The edges now include the climb and descent. The middle holds steady.
    const hold = (shot.end - shot.start) * 0.35;
    const first = heading(shot.start + hold);
    expect(first.y).toBeLessThan(-0.9);
    expect(heading(shot.end - hold).dot(first)).toBeCloseTo(1);
    const sprint = createRace(line, 20)!;
    expect(planRaceShots(sprint)(0, 1).shots[0].aerialFocus).toBeUndefined();
  });
  it("moves continuously between shots and across the lap seam even after seeking", () => {
    const race = createRace(
      {
        ...line,
        closed: true,
        points: [...line.points, { x: 24, y: 16, z: 3 }, { x: 2, y: 32, z: 1 }],
      },
      8
    )!;
    for (const aspect of [16 / 9, 9 / 16]) {
      const plan = planRaceShots(race);
      const camera = new PerspectiveCamera(46, aspect);
      const { shots } = plan(0, 4);
      expect(shots.length).toBeGreaterThan(2);
      for (const { end } of shots) {
        frameRace(camera, race, end - 0.0001, 4, plan);
        const before = camera.clone();
        frameRace(camera, race, end + 0.0001, 4, plan);
        expect(camera.position.distanceTo(before.position)).toBeLessThan(0.02);
        expect(camera.quaternion.angleTo(before.quaternion)).toBeLessThan(
          0.005
        );
        expect(Math.abs(camera.fov - before.fov)).toBeLessThan(0.02);
        const seek = new PerspectiveCamera(46, aspect);
        frameRace(seek, race, end + 0.0001, 4, planRaceShots(race));
        expect(seek.position.distanceTo(camera.position)).toBeLessThan(1e-8);
      }
    }
  });
  it("prepares successive laps in slices without replanning at the timing gate", () => {
    const route = {
      ...line,
      closed: true,
      points: [...line.points, { x: 24, y: 16, z: 3 }, { x: 2, y: 32, z: 1 }],
    };
    const race = createRace(route, 8)!;
    const reference = createRace(route, 8)!;
    const plan = planRaceShots(race);
    const direct = planRaceShots(reference);
    const samples = vi.spyOn(race, "distanceAt");
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => ++now);
    try {
      for (let lap = 0; lap < 3; lap++) {
        const current = plan(lap, 4);
        const passes = race.passes(lap);
        expect(race.prepareNextLap(lap, now + 2)).toBe(false);
        expect(race.prepareNextLap(lap, Infinity)).toBe(true);
        expect(plan.prepareNextLap(lap, 4, now + 3)).toBe(false);
        expect(plan(lap, 4)).toBe(current);
        expect(plan.prepareNextLap(lap, 4, Infinity)).toBe(true);
        expect(race.passes(lap)).toBe(passes);
        samples.mockClear();
        plan(lap + 1, 4);
        expect(samples).not.toHaveBeenCalled();
        const at = (lap + 1.02) * race.duration;
        const camera = new PerspectiveCamera(46, 16 / 9);
        const other = camera.clone();
        frameRace(camera, race, at, 4, plan);
        frameRace(other, reference, at, 4, direct);
        expect(camera.position).toEqual(other.position);
        expect(camera.quaternion.toArray()).toEqual(other.quaternion.toArray());
        for (let i = 0; i < 4; i++)
          expect(race.distanceAt(at, i)).toBe(reference.distanceAt(at, i));
      }
      // A restart and a change to solo must discard the queued pack shots.
      plan.prepareNextLap(3, 4, Infinity);
      plan(0, 1);
      expect(plan(1, 1).shots.map((s) => s.center)).toEqual(
        direct(1, 1).shots.map((s) => s.center)
      );
    } finally {
      clock.mockRestore();
      samples.mockRestore();
    }
  });
  it("keeps all active pilots in frame across aspect ratios, speeds and scales", () => {
    for (const route of [
      line,
      {
        ...line,
        points: [
          { x: 2, y: 1, z: 1 },
          { x: 2, y: 1, z: 4 },
        ],
      },
      {
        ...line,
        closed: true,
        points: [...line.points, { x: 65, y: 30, z: 6 }, { x: 2, y: 45, z: 1 }],
      },
    ]) {
      const race = createRace(route, route.closed ? 18 : 4)!;
      const shots = planRaceShots(race);
      for (const aspect of [16 / 9, 9 / 16]) {
        const camera = new PerspectiveCamera(46, aspect);
        for (let i = 0; i <= 100; i++) {
          const t = (race.duration * i) / 100;
          frameRace(camera, race, t, 4, shots);
          camera.updateMatrixWorld();
          for (let j = 0; j < 4; j++) {
            const d = race.distanceAt(t, j);
            if (d === null) continue;
            const p = race.racerPoint(d, j).project(camera);
            expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(0.83);
            expect(Math.abs(p.z)).toBeLessThan(1);
          }
        }
      }
    }
  });
  it("trades the lead on separate lines without reversing or jumping at a lap boundary", () => {
    const race = createRace(
      {
        ...line,
        closed: true,
        points: [...line.points, { x: 12, y: 14, z: 1 }, { x: 0, y: 14, z: 1 }],
      },
      6
    )!;
    const lap = race.duration;
    const leaders = new Set<number>();
    const last = [-1, -1, -1, -1];
    for (let i = 0; i <= 500; i++) {
      const time = (lap * i) / 500;
      const d = last.map((previous, index) => {
        const value = race.distanceAt(time, index);
        if (value === null) return -1;
        expect(value).toBeGreaterThan(previous);
        last[index] = value;
        return value;
      });
      leaders.add(d.indexOf(Math.max(...d)));
    }
    expect(leaders.size).toBeGreaterThan(1);
    expect(race.passes(0).some((p) => p.lead)).toBe(true);
    for (const i of [1, 2, 3]) {
      const seam = i * lap;
      expect(
        race.distanceAt(seam + 0.0001, i)! - race.distanceAt(seam - 0.0001, i)!
      ).toBeLessThan(0.005);
    }
    for (const index of [1, 2, 3]) {
      expect(
        race.racerPoint(6, index).distanceTo(race.point(6))
      ).toBeGreaterThan(0.3);
      expect(
        race
          .racerPoint(race.length - 0.001, index)
          .distanceTo(race.racerPoint(race.length + 0.001, index))
      ).toBeLessThan(0.01);
      const second = race.distanceAt(lap * 1.37, index);
      race.distanceAt(lap * 3.1, index);
      expect(race.distanceAt(lap * 1.37, index)).toBe(second);
    }
  });
  it("narrows the passing lines through a small opening and widens again", () => {
    const race = createRace(line, 5, [
      {
        kind: "gate",
        id: "small",
        x: 6,
        y: 0,
        rotation: 90,
        width: 0.6,
        height: 1,
      },
    ])!;
    for (const index of [1, 2]) {
      expect(Math.abs(race.racerPoint(6, index).z)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(race.racerPoint(11, index).z)).toBeGreaterThan(0.2);
    }
  });
  it("brakes into bends while solo stays at the requested speed", () => {
    const race = createRace(
      {
        ...line,
        points: [
          { x: 0, y: 0 },
          { x: 20, y: 0 },
          { x: 20, y: 20 },
        ],
      },
      8
    )!;
    const lap = race.duration;
    const pace = (t: number) =>
      race.distanceAt(t + 0.05, 0)! - race.distanceAt(t - 0.05, 0)!;
    expect(pace(lap / 2)).toBeLessThan(pace(lap / 4));
    expect(race.distanceAt(1, 0, 1)).toBeCloseTo(8);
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
    frameRace(camera, race, race.duration / 2, 1, null);
    expect(
      camera.position.clone().sub(pose.position).dot(pose.forward)
    ).toBeLessThan(0);
  });
  it("reproduces cinematic cuts, framing at the selected speed after seeking", () => {
    const race = createRace(
      {
        ...line,
        closed: true,
        points: [...line.points, { x: 10, y: 12, z: 4 }, { x: 0, y: 12, z: 2 }],
      },
      6
    )!;
    const shots = planRaceShots(race);

    const camera = new PerspectiveCamera(55, 9 / 16);
    const frame = (fraction: number, count = 4) => {
      frameRace(camera, race, race.duration * fraction, count, shots);
      camera.updateMatrixWorld();
      return camera.matrixWorld.toArray();
    };
    const pack = frame(0.3);
    expect(frame(0.3, 1)).not.toEqual(pack);
    frame(0.55);
    const pos = camera.position.clone();
    frame(0.5501);
    expect(camera.position.distanceTo(pos)).toBeLessThan(0.05);
    frame(0.98);
    expect(frame(0.3)).toEqual(pack);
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
