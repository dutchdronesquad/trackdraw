import { expect, it } from "vitest";
import {
  mobileGripAngle,
  parseWaypointValue,
  waypointGrip,
} from "@/lib/track/waypoint-edit";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { polylineDraft } from "../../helpers/editor-store";
import type { PolylinePoint, PolylineShape } from "@/lib/types";

function line(points: PolylinePoint[], closed = false): PolylineShape {
  return { ...polylineDraft({ points, closed }), id: "waypoints" };
}
const a = { x: 0, y: 0 },
  v = { x: 10, y: 0 },
  b = { x: 10, y: 10 };
it("fits the Auto radius to the samples on either side of a right angle", () => {
  const path = line([a, v, b]);
  const grip = waypointGrip(path, 1)!;
  expect(grip.turn).toBeNull();
  expect(grip.x).toBeCloseTo(-Math.SQRT1_2);
  expect(grip.y).toBeCloseTo(Math.SQRT1_2);
  const [left, right] = getPolyline2DDerived(path).smoothSegmentPoints;
  const cx = v.x + grip.x * grip.radius,
    cy = v.y + grip.y * grip.radius;
  for (const p of [left.at(-2)!, v, right[1]])
    expect(Math.hypot(p.x - cx, p.y - cy)).toBeCloseTo(grip.radius, 5);
});
it("wraps the closing leg and handles a retraced 180 degree bend", () => {
  expect(waypointGrip(line([v, b, a], true), 0)?.x).toBeCloseTo(-Math.SQRT1_2);
  expect(waypointGrip(line([a, v, a]), 1)).toMatchObject({
    x: -1,
    y: 0,
    radius: 0.5,
    ratio: 2,
  });
});
it("omits endpoints, coincident and nearly straight handles", () => {
  const path = line([a, v, { x: 20, y: 0.001 }]);
  for (const index of [0, 1, 2]) expect(waypointGrip(path, index)).toBeNull();
  expect(waypointGrip(line([a, a, b]), 1)).toBeNull();
});
it.each([
  ["2", 2],
  ["2.45", 2.5],
  ["2,45", 2.5],
  ["auto", undefined],
  ["", undefined],
  ["-1", undefined],
  ["0.49", undefined],
  ["0.5", 0.5],
  ["101", 100],
  ["oops", null],
] as const)("parses radius %s", (input, expected) => {
  expect(parseWaypointValue("turnRadius", input, "metric")).toBe(expected);
});
it("converts feet and clamps negative heights", () => {
  expect(parseWaypointValue("z", "-1", "metric")).toBe(0);
  expect(parseWaypointValue("turnRadius", "10", "imperial")).toBe(3);
  expect(parseWaypointValue("z", "", "metric")).toBeNull();
});

it("keeps the curve handle clear of the next touch target without changing the route", () => {
  const path = line([a, v, b]);
  const anchor = { x: 170, y: 240, width: 390, height: 796 };
  const angle = mobileGripAngle(path, 1, 6, anchor, 88, Math.PI / 2, 60);
  expect(
    Math.hypot(60 * Math.cos(angle), 60 * Math.sin(angle) - 60)
  ).toBeGreaterThan(32);
  expect(mobileGripAngle(path, 1, 6, anchor, 88, 0, 60)).toBe(0);
});
