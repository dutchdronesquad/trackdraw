import { expect, it } from "vitest";
import { getRaceLineProfile, routeVisits } from "@/lib/track/race-line-profile";
import { createDefaultDesign } from "@/lib/track/design";
import { gateDraft, polylineDraft } from "../../helpers/editor-store";
import type { PolylinePoint, Shape, PolylineShape } from "@/lib/types";

function profile(points: PolylinePoint[], closed = false) {
  const line: PolylineShape = {
    ...polylineDraft({ points, closed }),
    id: "track",
  };
  const shapes: Shape[] = [
    {
      ...polylineDraft({
        points: [
          { x: 22, y: 22 },
          { x: 23, y: 23 },
        ],
      }),
      id: "other",
    },
    line,
    { id: "gate", ...gateDraft({ x: 4, y: 0 }) },
    { id: "start", ...gateDraft({ x: 0, y: 0 }) },
  ];
  const design = {
    ...createDefaultDesign(),
    shapeOrder: shapes.map((s) => s.id),
    shapeById: Object.fromEntries(shapes.map((s) => [s.id, s])),
  };
  return getRaceLineProfile(design, line);
}
it("uses the selected route's flight distance and interpolates height between samples", () => {
  const data = profile([
    { x: 0, y: 0, z: 1 },
    { x: 8, y: 0, z: 7 },
  ]);
  expect(routeVisits(data).map((v) => v.index)).toEqual([0, -1]);
  expect(data).toMatchObject({
    length: 10,
    min: 1,
    max: 7,
    count: 2,
    closed: false,
  });
  expect(data.passages).toMatchObject([
    { number: 1, z: 1, d: 0 },
    { number: 2, z: 4, d: 5 },
  ]);
});
it("keeps a second pass through the same gate at its own height", () => {
  const data = profile([
    { x: 0, y: 0, z: 1 },
    { x: 4, y: 0, z: 2 },
    { x: 9, y: 0, z: 3 },
    { x: 4, y: 0, z: 4 },
    { x: 0, y: 0, z: 5 },
  ]);
  expect(routeVisits(data).filter((v) => v.shape.id === "gate")).toMatchObject([
    { index: 1, current: 1, total: 2, z: 2 },
    { index: 3, current: 2, total: 2, z: 4 },
  ]);
  expect(data.passages.map((p) => [p.number, p.z])).toEqual([
    [1, 1],
    [2, 2],
    [2, 4],
    [1, 5],
  ]);
});
it("includes the closing leg once and merges the visit across the seam", () => {
  const points = [
    { x: 0, y: 0, z: 1 },
    { x: 4, y: 8, z: 2 },
    { x: 8, y: 0, z: 3 },
  ];
  const loop = profile(points, true);
  expect(loop.length).toBeGreaterThan(profile(points).length);
  expect(loop.handles).toHaveLength(3);
  expect(loop.samples.at(-1)).toMatchObject({ ...points[0], d: loop.length });
  expect(loop.passages.map((p) => p.shape.id)).toEqual(["start", "gate"]);
});
