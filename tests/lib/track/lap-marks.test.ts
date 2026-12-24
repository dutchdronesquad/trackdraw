import { describe, expect, it } from "vitest";
import { lapMarks } from "@/lib/track/lap-marks";
import { createRace } from "@/lib/track/race-simulation";
import type { PolylineShape, Shape } from "@/lib/types";

const gate = (id: string, x: number, y: number): Shape => ({
  id,
  kind: "gate",
  x,
  y,
  rotation: 0,
  width: 2,
  height: 2,
});
const line = (points: [number, number][], closed: boolean): PolylineShape => ({
  id: "line",
  kind: "polyline",
  x: 0,
  y: 0,
  rotation: 0,
  closed,
  points: points.map(([x, y]) => ({ x, y })),
});

describe("lap marks", () => {
  it("lists obstacles in flying order and numbers only repeated kinds", () => {
    const flag: Shape = {
      id: "flag",
      kind: "flag",
      x: 20,
      y: 2,
      rotation: 0,
      radius: 0.2,
    };
    const cone: Shape = {
      id: "cone",
      kind: "cone",
      x: 25,
      y: 0,
      rotation: 0,
      radius: 0.2,
    };
    const race = createRace(
      line(
        [
          [0, 0],
          [40, 0],
        ],
        false
      ),
      10
    )!;
    const marks = lapMarks(race, [
      gate("late", 30, 0),
      gate("away", 30, 20),
      cone,
      flag,
      gate("early", 10, 0),
    ]);
    expect(marks.map((mark) => [mark.shape.id, mark.number])).toEqual([
      ["early", 1],
      ["flag", 0],
      ["late", 2],
    ]);
    expect(marks[0].at).toBeCloseTo(0.25, 1);
    expect(marks[2].at).toBeCloseTo(0.75, 1);
  });

  it("marks a start on a closed lap once and a revisited gate twice", () => {
    const start = createRace(
      line(
        [
          [0, 0],
          [20, 0],
          [20, 20],
          [0, 20],
        ],
        true
      ),
      10
    )!;
    const marks = lapMarks(start, [gate("start", 0, 0)]);
    expect(marks).toHaveLength(1);
    expect(marks[0].at).toBeLessThan(0.02);

    const back = createRace(
      line(
        [
          [0, 0],
          [20, 0],
          [20, 10],
          [10, 10],
          [10, -10],
        ],
        false
      ),
      10
    )!;
    expect(lapMarks(back, [gate("cross", 10, 0)])).toHaveLength(2);
  });
});
