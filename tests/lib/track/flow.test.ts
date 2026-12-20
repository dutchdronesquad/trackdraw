import { it, expect } from "vitest";
import type { PolylinePoint, PolylineShape, Shape } from "@/lib/types";
import { fitRaceLine } from "@/lib/track/flow-fit";
import { prepareFlow } from "@/lib/track/flow-edit";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { getPolylineSegment3DPoints } from "@/lib/track/geometry";
import { checkPassages, clearFlags } from "@/lib/track/route-passages";
import { reverseFlow, splitFlow } from "@/lib/track/flow-segment";
function route(points: PolylinePoint[], closed = false) {
  return {
    id: "line",
    kind: "polyline",
    points,
    closed,
    x: 0,
    y: 0,
    rotation: 0,
  } as PolylineShape;
}
const straight = route(
  Array.from({ length: 11 }, (_, i) => ({ x: i * 3, y: 0, z: i }))
);
it("spreads a pull across adjacent bends, preserving waypoints and limiting its reach", () => {
  const plan = prepareFlow(straight, 5, "line", { x: 16.5, y: 0 });
  const edited = plan.apply(0, 2);
  const rows = getPolyline2DDerived(route(edited)).smoothSegmentPoints;
  expect(rows[5][18].y).toBeCloseTo(2);
  expect(Math.abs(rows[3][18].y)).toBeGreaterThan(0.001);
  expect(edited[1]).toBe(straight.points[1]);
  expect(edited[9]).toBe(straight.points[9]);
  edited.forEach((p, i) => expect(p).toMatchObject(straight.points[i]));
  expect(
    getPolylineSegment3DPoints(JSON.parse(JSON.stringify(edited)))[5][18]
  ).toMatchObject(rows[5][18]);
  expect(plan.apply(0, 0)).toBe(straight.points);
});
it("fits a lap through the closing leg and supports splitting and reversing that leg", () => {
  const points = fitRaceLine(
    [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 4 },
      { x: 0, y: 4 },
    ],
    true
  );
  const lap = route(points, true);
  const mid = getPolyline2DDerived(lap).smoothSegmentPoints[3][18];
  expect(mid.x).toBeLessThan(0);
  const reverse = getPolyline2DDerived(route(reverseFlow(points, true), true));
  expect(reverse.smoothSegmentPoints[3][18].x).toBeCloseTo(mid.x);
  const extra = splitFlow(points, 4, mid);
  expect(extra.flow).toHaveLength(70);
  expect(
    prepareFlow(route([...points, extra], true), 0, "point").apply(0.5, 0)[0].x
  ).toBe(0.5);
});
const gate = {
  kind: "gate",
  id: "a",
  x: 0,
  y: 0,
  width: 2,
  rotation: 0,
} as Shape;
const line = route([
  { x: 0, y: -1 },
  { x: 0, y: 1 },
]);
it("compares repeated crossings, directions and order, allowing cyclic shifts", () => {
  const check = (a: PolylineShape, b: PolylineShape) =>
    checkPassages(a, b, [gate, { ...gate, id: "b", x: 4 }], 0.75).issues;
  const twice = route([...line.points, line.points[0]]);
  expect(check(line, twice).get("a")).toBe("extra");
  expect(check(twice, line).get("a")).toBe("missing");
  expect(check(line, route(line.points.slice().reverse())).get("a")).toBe(
    "direction"
  );
  const p = [...line.points, { x: 4, y: 1 }, { x: 4, y: -1 }],
    q = [...p.slice(2), ...p.slice(0, 2)];
  expect(check(route(p), route(q)).get("a")).toBe("order");
  expect(check(route(p, true), route(q, true)).size).toBe(0);
  expect(
    check(line, route(prepareFlow(line, 0, "line").apply(2, 0))).get("a")
  ).toBe("missing");
});
it("moves away from a nearby flag in one edit", () => {
  const flag = { kind: "flag", id: "f", x: 0.25, y: 0, rotation: 0 } as const;
  const track = route([
    { x: 0, y: -3 },
    { x: 0, y: 0 },
    { x: 0, y: 3 },
  ]);
  const result = checkPassages(track, track, [flag as Shape], 0.75);
  expect(result.issues.get("f")).toBe("close");
  const points = clearFlags(track, [result.rows[0].obstacle], 0.75);
  expect(
    checkPassages(track, route(points), [flag as Shape], 0.75).issues.size
  ).toBe(0);
});
