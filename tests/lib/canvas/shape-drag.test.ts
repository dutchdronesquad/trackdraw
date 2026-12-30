import { describe, expect, it } from "vitest";
import { createShapeDragResolver } from "@/lib/canvas/shape-drag";
import type { Shape } from "@/lib/types";

const field = { width: 60, height: 40, gridStep: 1 };
const gate = (id: string, x: number, y: number): Shape => ({
  id,
  kind: "gate",
  x,
  y,
  rotation: 0,
  width: 2,
  height: 2,
});
const line: Shape = {
  id: "line",
  kind: "polyline",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 30.3, y: 10.3, z: 1 },
    { x: 50.3, y: 10.3, z: 1 },
  ],
};
const shapes = [gate("own", 10, 8), gate("other", 20.4, 20.4), line];
const resolver = (snap: boolean) =>
  createShapeDragResolver({ field, shapes, shapeId: "own", snap });

describe("dragging one item", () => {
  it.each([
    ["the grid", { x: 13.3, y: 8.4 }, { x: 13, y: 8, snap: "grid" }],
    [
      "another obstacle",
      { x: 20.1, y: 20 },
      { x: 20.4, y: 20.4, snap: "obstacle" },
    ],
    ["a waypoint", { x: 30, y: 10.1 }, { x: 30.3, y: 10.3, snap: "waypoint" }],
    [
      "the Race Line",
      { x: 40.4, y: 10.4 },
      { x: 40.4, y: 10.3, snap: "raceLine" },
    ],
  ])("snaps to %s", (_, raw, expected) => {
    const result = resolver(true)(raw);
    expect(result.snap).toBe(expected.snap);
    expect(result.x).toBeCloseTo(expected.x);
    expect(result.y).toBeCloseTo(expected.y);
  });

  it("ignores its own starting position", () => {
    expect(resolver(true)({ x: 10.6, y: 8.2 })).toEqual({
      x: 11,
      y: 8,
      snap: "grid",
    });
  });

  it("keeps the exact position without snapping", () => {
    expect(resolver(false)({ x: 13.3, y: 8.4 })).toEqual({
      x: 13.3,
      y: 8.4,
      snap: null,
    });
  });

  it("stops at the same distance outside the field as the 2D canvas", () => {
    for (const snap of [true, false]) {
      expect(resolver(snap)({ x: 999, y: -999 })).toMatchObject({
        x: 180,
        y: -80,
      });
    }
  });
});
