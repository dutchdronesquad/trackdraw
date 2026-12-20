import { expect, it } from "vitest";
import { deriveTurns } from "@/lib/track/turns";
import {
  getPolyline2DDerived,
  getPolylineRouteWarnings,
} from "@/lib/track/polyline-derived";
import { getPolylineCurve3Derived } from "@/lib/track/polyline-derived-3d";
import {
  createFpvFlightPath,
  FPV_PATH_HEIGHT_OFFSET,
} from "@/lib/track/fpvCamera";
import {
  createDefaultDesign,
  serializeDesign,
  serializeDesignForShare,
  parseDesign,
} from "@/lib/track/design";
import { polylineToSvg } from "@/lib/export/svg/polyline";
import type { PolylinePoint, PolylineShape } from "@/lib/types";
import { polylineDraft } from "../../helpers/editor-store";

function path(points: PolylinePoint[], closed = false): PolylineShape {
  return { ...polylineDraft({ points, closed }), id: "line" };
}
const corner = { x: 10, y: 0, z: 3, turnRadius: 2 };
const start = { x: 0, y: 0, z: 1 },
  end = { x: 10, y: 8, z: 2 };
const right = path([start, corner, end]);

it("joins straight legs at the tangents of a level quarter circle", () => {
  const turn = deriveTurns(right.points)[1]!;
  expect(turn.center.x).toBeCloseTo(8);
  expect(turn.center.y).toBeCloseTo(2);
  expect(turn.entry[0]).toMatchObject({ x: 8, y: 0 });
  expect(turn.exit.at(-1)?.y).toBeCloseTo(2);
  for (const p of [...turn.entry, ...turn.exit]) {
    expect(Math.hypot(p.x - 8, p.y - 2)).toBeCloseTo(2, 8);
    expect(p.z).toBe(3);
  }
  const [a, b] = getPolyline2DDerived(right).smoothSegmentPoints;
  expect(a.filter((p) => p.x < 8).every((p) => p.y === 0)).toBe(true);
  expect(b.filter((p) => p.y > 2).every((p) => p.x === 10)).toBe(true);
});
it("makes a one-point semicircle between parallel gate legs", () => {
  const u = path([
    { x: 0, y: 12 },
    { x: 2, y: 0, turnRadius: 2 },
    { x: 4, y: 12 },
  ]);
  const [a, b] = getPolyline2DDerived(u).smoothSegmentPoints;
  expect(a.at(-1)?.y).toBeCloseTo(0);
  expect(a.filter((p) => p.y > 2).every((p) => Math.abs(p.x) < 1e-8)).toBe(
    true
  );
  expect(b.filter((p) => p.y > 2).every((p) => Math.abs(p.x - 4) < 1e-8)).toBe(
    true
  );
  expect(getPolylineRouteWarnings(u).some((w) => w.kind === "hairpin")).toBe(
    false
  );
});
it("keeps exact reversals, shallow turns and coincident neighbours finite", () => {
  for (const b of [start, corner, { x: 20, y: 0.001 }, { x: 20, y: 0 }]) {
    const line = path([start, corner, b]);
    for (const p of getPolyline2DDerived(line).smoothPoints)
      expect(Number.isFinite(p.x + p.y)).toBe(true);
  }
  expect(
    deriveTurns([start, corner, { x: 20, y: 0.001 }])[1]!.radius
  ).toBeCloseTo(2);
  expect(deriveTurns([start, corner, start])[1]!.exit.at(-1)?.y).toBeCloseTo(2);
});
it("limits the radius without mutating the requested value", () => {
  const line = path([start, { ...corner, turnRadius: 100 }, end]);
  expect(deriveTurns(line.points)[1]?.radius).toBeCloseTo(8);
  expect(getPolylineRouteWarnings(line)).toContainEqual({
    kind: "turn-radius",
    waypointIndex: 1,
  });
  expect(line.points[1].turnRadius).toBe(100);
});
it("shares a short straight between consecutive bends including the seam", () => {
  const points = [
    { x: 0, y: 0, turnRadius: 5 },
    { x: 10, y: 0, turnRadius: 5 },
    { x: 10, y: 2, turnRadius: 5 },
    { x: 0, y: 2, turnRadius: 5 },
  ];
  const turns = deriveTurns(points, true);
  for (const t of turns) expect(t?.radius).toBeCloseTo(1);
  const smooth = getPolyline2DDerived(path(points, true)).smoothPoints;
  expect(smooth[0]).toEqual(smooth.at(-1));
  expect(
    smooth.every(
      (p) => p.x >= -1e-8 && p.x <= 10.00001 && p.y >= -1e-8 && p.y <= 2.00001
    )
  ).toBe(true);
});
it("keeps open endpoints and ordinary routes unchanged", () => {
  const p = [start, { ...corner, turnRadius: undefined }, end];
  const open = path([...p.slice(0, 2), { ...end, turnRadius: 2 }]);
  expect(deriveTurns(open.points)).toEqual([null, null, null]);
  expect(
    getPolyline2DDerived(open).smoothSegmentPoints.at(-1)?.at(-1)
  ).toMatchObject(end);
  expect(getPolyline2DDerived(path(p)).smoothPoints).toEqual(
    getPolyline2DDerived(path(p.map(({ x, y, z }) => ({ x, y, z }))))
      .smoothPoints
  );
});
it("shares the sampled arc across SVG, 3D and FPV and preserves radii in JSON", () => {
  const design = {
    ...createDefaultDesign(),
    shapeOrder: [right.id],
    shapeById: { [right.id]: right },
  };
  for (const serialize of [serializeDesign, serializeDesignForShare]) {
    const parsed = parseDesign(JSON.parse(JSON.stringify(serialize(design))))!;
    expect(parsed.shapeById.line).toMatchObject({ points: right.points });
  }
  const fpv = createFpvFlightPath(right)!;
  const scene = getPolylineCurve3Derived(right)!;
  const samples = getPolyline2DDerived(right).smoothPoints;
  expect(scene.curve.points).toHaveLength(samples.length);
  samples.forEach(({ x, y }, i) => {
    expect(scene.curve.points[i].x).toBeCloseTo(x);
    expect(scene.curve.points[i].z).toBeCloseTo(y);
    expect(fpv.curve.points[i].y).toBeCloseTo(
      scene.curve.points[i].y + FPV_PATH_HEIGHT_OFFSET
    );
  });
  expect(polylineToSvg(right, 10)).toContain("80,0");
  const wider = path([start, { ...corner, turnRadius: 3 }, end]);
  expect(createFpvFlightPath(wider)?.length).not.toBeCloseTo(fpv.length);
});
