import { expect, it } from "vitest";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import {
  nearestRaceLinePoint,
  nearestTouchWaypoint,
  coincidentWaypoints,
  passageAt,
  snapOpeningHeight,
} from "@/lib/track/race-line-points";
import { gateDraft, polylineDraft } from "../../helpers/editor-store";
import type { Shape } from "@/lib/types";

const path = {
  ...polylineDraft({
    points: [
      { x: 0, y: 0, z: 1 },
      { x: 8, y: 0, z: 5 },
    ],
  }),
  id: "path",
};
it("interpolates height at the cursor projection rather than the midpoint", () => {
  expect(nearestRaceLinePoint(path, { x: 2, y: 0.2 })).toEqual({
    segmentIndex: 0,
    point: { x: 2, y: 0, z: 2 },
  });
});
it("uses the curved closing leg and keeps distant segments intact", () => {
  const loop = {
    ...path,
    closed: true,
    points: [
      ...path.points,
      { x: 12, y: 3, z: 2 },
      { x: 12, y: 8, z: 2 },
      { x: 7, y: 10, z: 3 },
      { x: 0, y: 8, z: 2 },
    ],
  };
  const before = getPolyline2DDerived(loop).smoothSegmentPoints;
  const middle = before[5][9];
  const hit = nearestRaceLinePoint(loop, { x: middle.x, y: middle.y })!;
  expect(hit.segmentIndex).toBe(5);
  expect(hit.point.z).toBeCloseTo(middle.z!);
  expect(hit.point.x).toBeLessThan(0);
  const after = getPolyline2DDerived({
    ...loop,
    points: [...loop.points, hit.point],
  });
  expect(after.smoothSegmentPoints[2]).toEqual(before[2]);
});
it("distinguishes vertically stacked 3D segments", () => {
  const stacked = {
    ...path,
    points: [
      { x: 0, y: 0, z: 1 },
      { x: 10, y: 0, z: 1 },
      { x: 10, y: 0, z: 4 },
      { x: 0, y: 0, z: 4 },
    ],
  };
  expect(
    nearestRaceLinePoint(stacked, { x: 5, y: 0, z: 4 })?.segmentIndex
  ).toBe(2);
});
const gate = { id: "g", ...gateDraft({ x: 0, y: 0 }) };
it("snaps within 30 cm of the rendered opening, only at the obstacle", () => {
  const near = { x: 0, y: 0, z: 1 };
  expect(snapOpeningHeight(near, [gate])?.z).toBeCloseTo(0.7);
  expect(snapOpeningHeight({ ...near, z: 1.01 }, [gate])).toBeNull();
  expect(snapOpeningHeight({ ...near, x: 6 }, [gate])).toBeNull();
});
it("chooses the closest opening including raised ladder levels and dive gates", () => {
  const shapes: Shape[] = [
    {
      id: "l",
      kind: "ladder",
      x: 0,
      y: 0,
      width: 2,
      height: 4,
      rungs: 2,
      elevation: 1,
      rotation: 0,
    },
    { id: "d", kind: "divegate", x: 0, y: 0, width: 2, rotation: 0 },
  ];
  for (const z of [1.7, 3.7, 2.7])
    expect(
      snapOpeningHeight({ x: 0, y: 0, z: z + 0.2 }, shapes)?.z
    ).toBeCloseTo(z);
});

it.each([3.9, 4.32, 12])(
  "picks the nearest overlapping touch handle at %s px/m in either drawing order",
  (ppm) => {
    const points = [
      { x: 45, y: 50 },
      { x: 49, y: 50 },
    ];
    for (const order of [points, [...points].reverse()]) {
      for (const [i, point] of order.entries()) {
        expect(
          nearestTouchWaypoint(
            order,
            { x: Math.round(point.x * ppm), y: Math.round(point.y * ppm) },
            ppm
          )
        ).toBe(i);
      }
    }
  }
);
it("keeps a 44px touch diameter and leaves the rest of the segment available", () => {
  const points = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
  ];
  expect(nearestTouchWaypoint(points, { x: 22, y: 0 }, 10)).toBe(0);
  expect(nearestTouchWaypoint(points, { x: 50, y: 0 }, 10)).toBeNull();
});
it("distinguishes visits at the same XY from close neighbours", () => {
  const points = [
    { x: 35, y: 23, z: 3.8 },
    { x: 35.1, y: 23, z: 0 },
    { x: 35, y: 23, z: 0 },
  ];
  expect(coincidentWaypoints(points, 2)).toEqual([0, 2]);
  expect(coincidentWaypoints(points, 1)).toEqual([1]);
});

it("distinguishes opposite visits at equal heights and wraps a closed line", () => {
  const crossing = {
    ...path,
    closed: true,
    points: [
      { x: 0, y: 0, z: 1 },
      { x: 4, y: 4, z: 1 },
      { x: 0, y: 0, z: 1 },
      { x: -4, y: 4, z: 1 },
    ],
  };
  const first = passageAt(crossing, 0);
  const second = passageAt(crossing, 2);
  expect(first).toMatchObject({ legs: [3, 0], from: 1, to: 2 });
  expect(second).toMatchObject({ legs: [1, 2], from: 3, to: 4 });
  expect(first?.angle).toBeLessThan(90);
  expect(second?.angle).toBeGreaterThan(90);
  expect(passageAt(crossing, 3)).toMatchObject({
    legs: [2, 3],
    from: 4,
    to: 1,
  });
  expect(passageAt({ ...crossing, closed: false }, 3)).toMatchObject({
    legs: [2],
    from: 3,
    to: 4,
  });
});
