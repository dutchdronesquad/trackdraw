import { getPolylineSegment3DPoints } from "@/lib/track/geometry";
import { describe, expect, it } from "vitest";
import { getHeadroom } from "@/lib/track/headroom";
import {
  createDefaultDesign,
  serializeDesign,
  parseDesign,
  serializeDesignForShare,
} from "@/lib/track/design";
import { trackCheck } from "@/lib/track/track-check";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import type { PolylineShape } from "@/lib/types";

function line(...heights: number[]): PolylineShape {
  return {
    kind: "polyline",
    id: "a",
    x: 0,
    y: 0,
    rotation: 0,
    points: heights.map((z, i) => ({ x: i * 3, y: 2, z })),
  };
}

describe("indoor ceiling", () => {
  it("does not check outdoor fields or incomplete routes", () => {
    expect(getHeadroom(line(8, 9))).toBeNull();
    expect(getHeadroom(line(8), 5)).toBeNull();
    expect(getHeadroom(line(), 5)).toBeNull();
  });
  it("checks the crest between waypoints, including the closing leg", () => {
    const path = line(1, 4, 4, 1);
    const report = getHeadroom(path, 4.7)!;
    expect(report.height).toBeGreaterThan(4.2);
    expect(report.free).toBeCloseTo(4.7 - report.height);
    expect(report.warning).toBe(true);
    const seam = line(4, 1, 1, 4);
    expect(getHeadroom(seam, 5)?.height).toBe(4);
    expect(getHeadroom({ ...seam, closed: true }, 5)?.height).toBeGreaterThan(
      4
    );
  });
  it("reports a single navigable finding at 50 cm and handles an exceeded ceiling", () => {
    const path = line(1, 2);
    const design = createDefaultDesign();
    design.shapeById.a = path;
    design.shapeOrder = ["a"];
    const warnings = () =>
      trackCheck(design, 0.75).issues.filter(
        (i) =>
          i.issue?.type === "route-warning" && i.issue.warningKind === "ceiling"
      );
    expect(warnings()).toEqual([]);
    design.field.ceilingHeight = 2.5;
    expect(warnings()).toMatchObject([{ waypoint: 1, route: { id: "a" } }]);
    design.field.ceilingHeight = 2.51;
    expect(warnings()).toEqual([]);
    expect(getHeadroom(path, 1.5)).toMatchObject({ free: -0.5, warning: true });
    const edited = line(1, 3);
    expect(getHeadroom(edited, 2.51)?.warning).toBe(true);
  });
  it("matches the sampled 3D profile on uneven, repeated and shaped legs", () => {
    const path = line(0, 4.1, 4, 0.2, 0.5);
    path.points[1].x = 0;
    path.points[3].y = 5;
    for (const closed of [true, false]) {
      for (const turnRadius of [undefined, 1]) {
        const points = path.points.map((p, i) =>
          i === 2 ? { ...p, turnRadius } : p
        );
        const xyz = getPolylineSegment3DPoints(points, {
          closed,
          samplesPerSegment: 18,
        });
        const expected = Math.max(...xyz.flat().map((p) => p.z));
        expect(getHeadroom({ ...path, points, closed }, 8)?.height).toBeCloseTo(
          expected,
          9
        );
      }
    }
  });
  it("includes the approach to a closed lap", () => {
    const lap = {
      ...line(1, 1, 1),
      closed: true,
      leadIn: {
        points: [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 1, z: 5 },
          { x: 0, y: 2, z: 1 },
        ],
      },
    };
    expect(getHeadroom(lap, 5.25)).toMatchObject({ height: 5, warning: true });
  });
  it("round trips valid ceiling heights through JSON and shared designs, dropping malformed values", () => {
    const d = createDefaultDesign();
    d.field.ceilingHeight = 8.5;
    expect(
      parseDesign(JSON.parse(JSON.stringify(serializeDesign(d))))?.field
        .ceilingHeight
    ).toBe(8.5);
    expect(serializeDesignForShare(d).field.ceilingHeight).toBe(8.5);
    expect(publicTeamSnapshot(d, "snapshot").field.ceilingHeight).toBe(8.5);
    for (const ceilingHeight of [-1, 0, Infinity, "8", null]) {
      expect(
        parseDesign({ ...d, field: { ...d.field, ceilingHeight } })?.field
          .ceilingHeight
      ).toBeUndefined();
    }
  });
});
