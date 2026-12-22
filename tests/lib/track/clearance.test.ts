import { createDefaultDesign } from "@/lib/track/design";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { describe, expect, it } from "vitest";
import type {
  GateShape,
  LadderShape,
  PolylinePoint,
  PolylineShape,
  Shape,
} from "@/lib/types";
import { reviewClearance } from "@/lib/track/clearance";
import { attachPassage } from "@/lib/track/passages";

const gate: GateShape = {
  kind: "gate",
  id: "gate",
  x: 0,
  y: 0,
  width: 2,
  height: 2,
  thick: 0.1,
  rotation: 0,
};
const ladder: LadderShape = {
  ...gate,
  id: "ladder",
  kind: "ladder",
  rungs: 2,
  height: 4,
  elevation: 1,
};
const line = (points: PolylinePoint[]): PolylineShape => ({
  id: "line",
  kind: "polyline",
  rotation: 0,
  x: 0,
  y: 0,
  points,
});
const cross = (x = 0, z = 0.7) =>
  line([
    { x, y: -3, z },
    { x, y: 3, z },
  ]);
function run(
  path: PolylineShape,
  shapes: Shape[] = [gate],
  diameter = 0.2,
  margin = 0.1,
  ceiling?: number
) {
  return reviewClearance({ line: path, shapes, diameter, margin, ceiling });
}
describe("swept drone clearance", () => {
  it("distinguishes open space, low clearance and contact without changing the route", () => {
    expect(run(cross()).hits).toEqual([]);
    const path = cross(0.8);
    const saved = structuredClone(path);
    expect(run(path).hits[0].gap).toBeCloseTo(0.045, 2);
    expect(run(path, [gate], 0.2, 0.03).hits).toEqual([]);
    expect(run(path, [gate], 0.4).hits[0].gap).toBeLessThan(0);
    expect(path).toEqual(saved);
  });
  it("sweeps thin rotated posts between endpoints", () => {
    const path = line([
      { x: -20, y: 1, z: 0.7 },
      { x: 20, y: 1, z: 0.7 },
    ]);
    expect(
      run(path, [{ ...gate, x: 1.027, thick: 0.001, rotation: 90 }], 0.02, 0)
        .hits[0].gap
    ).toBeLessThan(0);
  });
  it("checks bowed sections even when the straight waypoint chord clears", () => {
    const path = line(
      [-1.6, 0.65, 0.65, -1.6].map((x, i) => ({
        x,
        y: [-6, -2, 2, 6][i],
        z: 0.7,
      }))
    );
    expect(run(cross(0.65)).hits).toHaveLength(0);
    expect(run(path).hits.some((h) => h.gap <= 0)).toBe(true);
  });
  it("checks the floor and configured ceiling in preview coordinates", () => {
    expect(run(cross(0, 0), [], 0.65).hits[0].surface).toBe("floor");
    expect(run(cross(), [], 0.2, 0.1, 1.15).hits[0].surface).toBe("ceiling");
  });
  it("reviews both passes through a raised ladder, including approach direction", () => {
    const a = { x: 0, y: -4, z: 1.7 },
      b = { x: 0, y: 4, z: 1.7 };
    const p = attachPassage({ ...a, y: 0 }, ladder, a, b);
    const high = attachPassage({ ...p, z: 3.7 }, ladder, b, a);
    const route = line([a, p, b, high, { ...a, z: 3.7 }]);
    const result = run(route, [ladder], 0.3, 0.22);
    expect(result.hits.map((h) => h.level)).toEqual([1, 2]);
    expect(result.hits.every((h) => !h.wrongWay)).toBe(true);
    const wrong = { ...p, passage: { ...p.passage!, reverse: true } };
    expect(run(line([a, wrong, b]), [ladder]).hits[0]).toMatchObject({
      wrongWay: true,
      level: 1,
    });
    expect(run(cross(0, 0.7), [ladder]).hits[0].gap).toBeLessThan(0);
  });
  it("keeps a raised frame hollow and reports unsupported geometry and budget limits", () => {
    const raised = {
      ...gate,
      frameProfile: "rectangle" as const,
      elevation: 1,
    };
    expect(run(cross(0, 1.7), [raised]).hits).toEqual([]);
    expect(run(cross(0, 0.7), [raised]).hits[0].gap).toBeLessThan(0);
    expect(run(cross(), [{ ...gate, kind: "divegate" }]).unsupported).toEqual([
      "divegate",
    ]);
    expect(run(line(Array(513).fill({ x: 1, y: 2 }))).limited).toBe(true);
  });
});

it("only checks venue walls with an explicit perimeter", () => {
  const path = line([
    { x: 0, y: 35, z: 1 },
    { x: 0, y: 41, z: 1 },
  ]);
  expect(run(path, []).hits).toHaveLength(0);
  expect(
    reviewClearance({
      line: path,
      shapes: [],
      diameter: 0.2,
      margin: 0.1,
      hallCenter: [0, 0],
    }).hits[0].surface
  ).toBe("wall");
});

it("preserves linked geometry and clearance without exposing arbitrary point metadata", () => {
  const a = { x: 0, y: -4, z: 1.7 },
    b = { x: 0, y: 4, z: 1.7 };
  const p = attachPassage({ ...a, y: 0 }, ladder, a, b);
  const extra = { ...p, passage: { ...p.passage!, privateNote: "omit-me" } };
  const route = line([a, extra, b]);
  const design = {
    ...createDefaultDesign(),
    shapeOrder: ["ladder", "line"],
    shapeById: { ladder, line: route },
  };
  const shared = publicTeamSnapshot(design, "snapshot");
  expect(JSON.stringify(shared)).not.toContain("omit-me");
  expect(
    run(shared.shapeById.line as PolylineShape, [shared.shapeById.ladder], 0.4)
  ).toEqual(run(route, [ladder], 0.4));
});
