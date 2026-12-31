import { expect, it } from "vitest";
import { getCourseBounds } from "@/lib/canvas/course-bounds";
import type { Shape, TrackDesign } from "@/lib/types";

const design = (...shapes: Partial<Shape>[]) =>
  ({
    field: { width: 60, height: 40 },
    shapeOrder: shapes.map((_, i) => String(i)),
    shapeById: Object.fromEntries(shapes.map((shape, i) => [i, shape])),
  }) as unknown as TrackDesign;

it("uses the field while the track is empty", () => {
  expect(getCourseBounds(design())).toEqual({
    x: 0,
    y: 0,
    width: 60,
    height: 40,
  });
});

it("keeps some room around a single obstacle", () => {
  expect(getCourseBounds(design({ kind: "gate", x: 30, y: 20 }))).toEqual({
    x: 20,
    y: 10,
    width: 20,
    height: 20,
  });
});

it("covers the obstacles and the points of the line", () => {
  const bounds = getCourseBounds(
    design({ kind: "gate", x: 10, y: 5 }, {
      kind: "polyline",
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 30 },
      ],
    } as Partial<Shape>)
  );
  expect(bounds).toEqual({ x: -3, y: -3, width: 56, height: 36 });
});
