import { expect, it } from "vitest";
import { assistRaceLine } from "@/lib/track/assist-race-line";
import { smoothPolylinePointSegments } from "@/lib/track/geometry";
import { reverseFlow } from "@/lib/track/flow-segment";
import { openings } from "@/lib/track/passages";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import { gateDraft, ladderDraft, flagDraft } from "../../helpers/editor-store";
const gate = {
  ...gateDraft({ x: 0, y: 0, rotation: 0, width: 2, height: 2 }),
  id: "g",
};
const dive = {
  kind: "divegate",
  id: "d",
  rotation: 0,
  x: 0,
  y: 0,
  elevation: 3,
  width: 2,
  height: 2,
} as const;
const a = { x: 0, y: -6 },
  b = { x: 0, y: 6 };
it("finds a gate between clicks and respects bypass, near misses and parallel lines", () => {
  expect(assistRaceLine([a, b], false, [gate])[1].passage?.mode).toBe(
    "through"
  );
  expect(
    assistRaceLine([a, { ...b, freehand: true }], false, [gate])
  ).toHaveLength(2);
  expect(
    assistRaceLine(
      [
        { x: -6, y: 0 },
        { x: 6, y: 0 },
      ],
      false,
      [gate]
    )
  ).toHaveLength(2);
  expect(assistRaceLine([a, b], false, [{ ...gate, x: 2 }])).toHaveLength(2);
  expect(assistRaceLine([a, { x: 0, y: 0 }, b], false, [gate])).toHaveLength(3);
});
it("keeps the flag on the same side and makes room", () => {
  const flag = { ...flagDraft({ x: 0.25, y: 0, radius: 0.2 }), id: "f" };
  const p = assistRaceLine([a, b], false, [flag])[1];
  expect(p.x).toBeCloseTo(-0.75);
  expect(p.passage?.obstacleId).toBe("f");
});
it("flies through a horizontal opening in either direction and reverses the lap", () => {
  const down = assistRaceLine([a, b], false, [dive]);
  const up = assistRaceLine(
    [
      { ...a, z: 1 },
      { ...b, z: 5 },
    ],
    false,
    [dive]
  );
  const descending = assistRaceLine(
    [
      { ...a, z: 5 },
      { ...b, z: 1 },
    ],
    false,
    [dive]
  );
  expect(descending[1].passage?.reverse).toBe(true);
  expect(down[1].passage?.reverse).toBe(true);
  expect(up[1].passage?.reverse).toBe(false);
  for (const points of [down, descending, up, reverseFlow(down)]) {
    const [before, after] = smoothPolylinePointSegments(points);
    const sign = points[1].passage?.reverse ? -1 : 1;
    const center = points[1].z!;
    expect(center + POLYLINE_3D_HEIGHT_OFFSET).toBeCloseTo(3);
    expect(sign * (before.at(-2)!.z! - center)).toBeLessThan(0);
    expect(sign * (after[1].z! - center)).toBeGreaterThan(0);
  }
});
it("steps down a ladder without dropping to ground between visits", () => {
  const ladder = {
    ...ladderDraft({ x: 0, y: 0, rotation: 0, rungs: 3, height: 4.5 }),
    id: "l",
  };
  const points = assistRaceLine(
    [
      a,
      { x: 0, y: 0 },
      { x: 0, y: 3 },
      { x: 4, y: 3 },
      { x: 4, y: -3 },
      { x: 0, y: -3 },
      { x: 0, y: 0 },
      b,
    ],
    false,
    [ladder]
  );
  const hits = points.filter((p) => p.passage);
  expect(hits.map((p) => p.z)).toEqual([
    openings(ladder)[2].bottom,
    openings(ladder)[1].bottom,
  ]);
  expect(points[3].z).toBeGreaterThan(hits[1].z!);
});
