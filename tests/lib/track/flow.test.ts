import { it, expect } from "vitest";
import type { PolylinePoint, PolylineShape, Shape } from "@/lib/types";
import { fitDraft, fitRaceLine } from "@/lib/track/flow-fit";
import { prepareFlow } from "@/lib/track/flow-edit";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { getPolylineSegment3DPoints } from "@/lib/track/geometry";
import { checkPassages, clearFlags } from "@/lib/track/route-passages";
import { hasFlow, reverseFlow, splitFlow } from "@/lib/track/flow-segment";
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
  const fitted = route(fitRaceLine(straight.points));
  const plan = prepareFlow(fitted, 5, "line", { x: 16.5, y: 0 });
  const edited = plan.apply(0, 2);
  const rows = getPolyline2DDerived(route(edited)).smoothSegmentPoints;
  expect(rows[5][18].y).toBeCloseTo(2);
  expect(Math.abs(rows[3][18].y)).toBeGreaterThan(0.001);
  expect(edited[1]).toBe(fitted.points[1]);
  expect(edited[9]).toBe(fitted.points[9]);
  edited.forEach((p, i) => expect(p).toMatchObject(straight.points[i]));
  expect(
    getPolylineSegment3DPoints(JSON.parse(JSON.stringify(edited)))[5][18]
  ).toMatchObject(rows[5][18]);
  expect(plan.apply(0, 0)).toBe(fitted.points);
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

it.each(["point", "line", "grip"] as const)(
  "fits a legacy lap on the first %s edit and retains prior adjustments",
  (kind) => {
    const lap = route(
      straight.points.map((p, i) => ({ ...p, y: Math.sin(i) })),
      true
    );
    const plan = prepareFlow(lap, 2, kind);
    expect(plan.apply(0, 0)).toBe(lap.points);
    expect(lap.points.some(hasFlow)).toBe(false);
    const edited = plan.apply(0, 1);
    expect(edited.every(hasFlow)).toBe(true);
    expect(edited[7]).toEqual(fitRaceLine(lap.points, true)[7]);
    expect(fitRaceLine(edited, true)).toBe(edited);
    const next = prepareFlow(route(edited, true), 7, "line").apply(1, 0);
    expect(next[2]).toBe(edited[2]);
  }
);
it("preserves manual legs and fixed radii on a partially shaped route", () => {
  const points = straight.points.slice();
  points[0] = fitRaceLine(points)[0];
  points[2] = { ...points[2], turnRadius: 2 };
  const fitted = fitRaceLine(points);
  expect(fitted[0]).toBe(points[0]);
  expect(fitted[2].turnRadius).toBe(2);
  expect(hasFlow(fitted[7])).toBe(true);
});
it("leaves an unchanged draft alone and fits a new ending without recycling a closing bend", () => {
  const original = route(fitRaceLine(straight.points, true), true);
  expect(fitDraft(original.points, true, original)).toBe(original.points);
  const extended = fitDraft(
    [...original.points, { x: 34, y: 4 }],
    false,
    original
  );
  expect(extended[0]).toBe(original.points[0]);
  expect(extended.at(-2)?.flow).not.toEqual(original.points.at(-1)?.flow);
  expect(hasFlow(extended.at(-2)!)).toBe(true);
  expect(
    fitDraft([...straight.points, { x: 34, y: 4 }], false, straight)
      .slice(0, -1)
      .every(hasFlow)
  ).toBe(true);
});
