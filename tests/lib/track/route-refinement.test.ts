import { describe, it, expect } from "vitest";
import {
  createDefaultDesign,
  serializeDesign,
  parseDesign,
} from "@/lib/track/design";
import { refineGeneratedRoute } from "@/lib/track/route-refinement";
import { reviewCurve } from "@/lib/track/route-quality";
import { attachPassage, resolvePassage } from "@/lib/track/passages";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import { createFpvFlightPath } from "@/lib/track/fpvCamera";
import { smoothPolyline3D } from "@/lib/track/geometry";
import { createStarterLayoutDesign } from "@/lib/planning/starter-layouts";
import type {
  Shape,
  GateShape,
  PolylineShape,
  TrackDesign,
  PolylinePoint,
} from "@/lib/types";

const gate = (id: string, x: number, y: number): GateShape => ({
  id,
  x,
  y,
  kind: "gate",
  width: 2,
  height: 2,
  rotation: 90,
});
function track(...shapes: Shape[]): TrackDesign {
  return {
    ...createDefaultDesign(),
    shapeOrder: shapes.map((o) => o.id),
    shapeById: Object.fromEntries(shapes.map((o) => [o.id, o])),
  };
}
function refine(
  d: TrackDesign,
  line?: PolylineShape,
  order?: string[],
  flip?: Set<string>
) {
  const result = refineGeneratedRoute(d, line, order, flip, () => 0);
  if (typeof result === "string") throw new Error(result);
  return result;
}
const line = (points: PolylinePoint[], closed = false): PolylineShape => ({
  id: "lap",
  kind: "polyline",
  points,
  closed,
  x: 0,
  y: 0,
  rotation: 0,
});
describe("constrained route suggestions", () => {
  it("preserves stacked visits, a spiral's free guides and the return to a gate", () => {
    const ladder = {
      id: "stack",
      kind: "ladder",
      x: 10,
      y: 12,
      width: 2,
      height: 6,
      rotation: 90,
      rungs: 3,
    } as const;
    const g = gate("g", 3, 12);
    const high = attachPassage({ x: 10, y: 12, z: 4.7 }, ladder, g, {
      x: 14,
      y: 12,
    });
    const low = attachPassage({ x: 10, y: 12, z: 2.7 }, ladder, g, {
      x: 14,
      y: 12,
    });
    const entry = attachPassage(g, g, { x: 0, y: 12 }, ladder);
    const authored = line(
      [
        entry,
        high,
        { x: 14, y: 14, z: 3.6 },
        { x: 9, y: 16, z: 3 },
        { x: 7, y: 13, z: 2.6 },
        low,
        { x: 16, y: 10, z: 1.6 },
        { x: 2, y: 7, z: 1 },
        entry,
        { x: 5, y: 14, z: 1 },
      ],
      true
    );
    const d = track(ladder, g, authored);
    const before = JSON.stringify(d);
    const result = refine(d, authored);
    expect(result.path.closed).toBe(true);
    expect(result.visits.map((v) => v.id)).toEqual([
      "g",
      "stack",
      "stack",
      "g",
    ]);
    expect(result.path.points[1].passage).toMatchObject({
      level: 2,
      aboveSill: 0.3,
    });
    expect(result.path.points[5].passage).toMatchObject({
      level: 1,
      aboveSill: 0.3,
    });
    const flipped = refine(d, authored, undefined, new Set(["5"]));
    expect(flipped.path.points[1]).toEqual(result.path.points[1]);
    expect(flipped.path.points[5].passage?.reverse).not.toBe(
      low.passage?.reverse
    );
    expect(JSON.stringify(d)).toBe(before);
  });
  it("keeps an explicit overpass and reports an unintended extra plane crossing between samples", () => {
    const g = gate("a", 10, 10);
    const over = resolvePassage(
      {
        x: 10,
        y: 10,
        passage: {
          mode: "over",
          obstacleId: "a",
          heading: 0,
          pitch: 0,
          reverse: true,
          clearance: 0.8,
        },
      },
      g
    );
    const path = line([{ x: 1, y: 10, z: 1 }, over, { x: 20, y: 10, z: 1 }]);
    const d = track(g, path);
    const r = refine(d, path);
    expect(r.path.points[1].passage).toEqual(over.passage);
    expect(r.quality.issues.size).toBe(0);
    const extra = { ...gate("b", 14.7, 10), height: 6 };
    expect(reviewCurve(track(g, extra), r.path, r.visits)).toMatchObject({
      issues: new Map([["1", "crossing"]]),
    });
  });
  it("keeps flag clearance and remains editable across JSON, FPV and portable snapshots", () => {
    const d = track(
      gate("a", 0, 10),
      { id: "f", kind: "flag", x: 8, y: 10, radius: 0.1, rotation: 90 },
      gate("b", 16, 10)
    );
    const r = refine(d);
    expect(r.quality.issues.size).toBe(0);
    expect(r.quality.minHeight).toBeGreaterThan(0.3);
    expect(r.path.points[2].passage?.mode).toBe("left");
    const saved = track(...Object.values(d.shapeById), r.path);
    const parsed = parseDesign(
      JSON.parse(JSON.stringify(serializeDesign(saved)))
    )!;
    expect(parsed.shapeById[r.path.id]).toMatchObject({
      points: r.path.points,
    });
    const snap = toViewerDesignSnapshot(saved).design.shapes.at(-1)!;
    if (snap.kind !== "polyline") throw new Error("Missing snapshot line");
    expect(snap.points).toEqual(
      smoothPolyline3D(r.path.points, { samplesPerSegment: 18 })
    );
    expect(createFpvFlightPath(r.path)?.length).toBeGreaterThan(16);
  });
  it("resolves dives and climbs in opposite directions and bounds added guides", () => {
    const d = track(
      gate("a", 0, 10),
      {
        id: "d",
        kind: "divegate",
        x: 10,
        y: 10,
        width: 2,
        height: 2,
        elevation: 3,
        rotation: 0,
        tilt: 0,
      },
      gate("b", 20, 10)
    );
    for (const flip of [true, false]) {
      const result = refine(
        d,
        undefined,
        undefined,
        new Set(flip ? ["d"] : [])
      );
      const slot = result.visits[1].slot;
      const pts = result.path.points;
      expect(Math.sign(pts[slot + 1].z! - pts[slot - 1].z!)).toBe(
        flip ? 1 : -1
      );
      if (!flip) {
        // A short run from a low manual waypoint used to leave only 1.6 m
        // for the climb. Keep the crest in the last 40% of the approach.
        const approach = { x: 6, y: 10, z: 2 };
        const target = line([
          pts[slot - 2],
          approach,
          pts[slot],
          pts[slot + 2],
        ]);
        const updated = refine(d, target);
        const opening = updated.visits[1].slot;
        const [start, crest, gate, exit] = updated.path.points.slice(
          opening - 2,
          opening + 2
        );
        expect(start).toMatchObject(approach);
        expect(crest.x - start.x).toBeGreaterThan(0.6 * (gate.x - start.x));
        expect(crest.z).toBeGreaterThan(gate.z! + 1);
        expect(exit.z).toBeLessThan(gate.z!);
        expect(updated.quality.issues.has(updated.visits[1].key)).toBe(false);
      }
      expect(result.quality.minHeight).toBeGreaterThan(0.1);
      expect(refine(d, result.path).path.points.length).toBe(pts.length);
    }
  });
  it("flags wrong-way approaches, ground hits and unsupported constraints on the sampled path", () => {
    const g = gate("a", 10, 10);
    const visit = attachPassage(g, g, { x: 20, y: 10 }, { x: 0, y: 10 });
    const path = line([{ x: 0, y: 10, z: -1 }, visit, { x: 20, y: 10, z: 1 }]);
    const d = track(g, path);
    const visits = [{ key: "one", id: g.id, slot: 1, point: visit }];
    const review = reviewCurve(d, path, visits);
    if (typeof review === "string") throw new Error(review);
    expect(review.minHeight).toBeLessThan(0);
    expect(refineGeneratedRoute(d, path)).toBe("conflict");
    const wrongWay = line([
      { x: 0, y: 10, z: 1 },
      { x: 10, y: 10, z: 0.7 },
      { x: 20, y: 10, z: 1 },
    ]);
    expect(reviewCurve(d, wrongWay, visits)).toMatchObject({
      issues: new Map([["one", "direction"]]),
    });
    expect(refineGeneratedRoute(d, path, ["unknown"])).toBe("conflict");
  });
  it("rejects conflicts and aborts expensive work without changing a design", () => {
    const d = track(gate("a", 1, 1), gate("b", 1, 1));
    expect(refineGeneratedRoute(d)).toBe("conflict");
    const tiny = track({ ...gate("a", 2, 3), width: 0.1 }, gate("b", 6, 3));
    expect(refineGeneratedRoute(tiny)).toBe("conflict");
    let time = 0;
    expect(
      refineGeneratedRoute(
        track(gate("a", 1, 1), gate("b", 10, 1)),
        undefined,
        undefined,
        undefined,
        () => (time += 120)
      )
    ).toBe("budget");
  });
  it.each(["compact-race-start", "technical-ladder-line", "open-practice"])(
    "reviews the final sampled curve on %s",
    (id) => {
      const d = createStarterLayoutDesign(id)!;
      const r = refine(d);
      expect(r.quality.minHeight).toBeGreaterThan(0.1);
      expect(r.quality.maxTurn).toBeLessThan(Math.PI / 6);
      expect(r.quality.maxSlopeChange).toBeLessThan(Math.PI / 20);
      expect(r.quality.issues.size).toBeLessThanOrEqual(1);
      expect(r.visits.map((v) => v.id)).toEqual(d.shapeOrder.slice(1));
    }
  );
});
