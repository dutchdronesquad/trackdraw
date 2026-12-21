import { it, expect } from "vitest";
import { raceLineCrossings } from "@/lib/track/race-line-crossings";
import {
  gateDraft,
  ladderDraft,
  polylineDraft,
} from "../../helpers/editor-store";
import { attachPassage } from "@/lib/track/passages";

const gate = { id: "g", ...gateDraft({ x: 0, y: 0 }) };
function line(...points: number[][]) {
  return {
    id: "line",
    ...polylineDraft({ points: points.map(([x, y, z]) => ({ x, y, z })) }),
  };
}

it("orders crossing strokes by interpolated height, independently of paint order", () => {
  const a = line([-2, 0, 0], [2, 0, 4]),
    b = { ...line([1, -3, 2], [1, 3, 2]), id: "other" };
  for (const shapes of [
    [a, b],
    [b, a],
  ]) {
    const { bridges } = raceLineCrossings(shapes);
    expect(bridges).toHaveLength(1);
    expect(bridges[0].route.line).toBe(a);
    expect(bridges[0].height).toBeCloseTo(3.3);
  }
  expect(
    raceLineCrossings([a, line([1, -3, 3], [1, 3, 3])]).bridges
  ).toHaveLength(0);
});

it("shows both passes of a figure eight at the same gate", () => {
  const path = line(
    [-4, -4, 0.7],
    [0, 0, 0.7],
    [4, 4, 0.7],
    [4, -4, 3],
    [0, 0, 3],
    [-4, 4, 3]
  );
  const { bridges, ticks, highlights } = raceLineCrossings([gate, path]);
  expect(highlights).toHaveLength(1);
  expect(ticks).toMatchObject([{ x: 0, y: 0, height: 3.3 }]);
  expect(bridges.length).toBeGreaterThan(0);
  expect(bridges.every((b) => b.height === 3.3)).toBe(true);
});

it("fills only the top ladder opening in a stack, also for legacy samples", () => {
  const ladder = {
    id: "ladder",
    ...ladderDraft({ height: 4, rungs: 2, elevation: 2 }),
  };
  const path = line([0, -3, 4.7], [0, 3, 4.7]);
  const [a, b] = path.points;
  const p = attachPassage({ x: 0, y: 0, z: 4.7 }, ladder, a, b);
  for (const route of [path, { ...path, points: [a, p, b] }]) {
    const { highlights, bridges, ticks } = raceLineCrossings([
      gate,
      ladder,
      route,
    ]);
    expect(highlights).toHaveLength(1);
    expect(highlights[0].slot[0].y).toBeCloseTo(4);
    expect(bridges).toHaveLength(0);
    expect(ticks).toHaveLength(0);
  }
});

it("checks actual rotated clear openings and ignores misses and parallel runs", () => {
  const frame = {
    ...gate,
    frameProfile: "hoop" as const,
    rotation: 90,
    elevation: 2,
  };
  for (const [y, z, count] of [
    [0, 2.7, 1],
    [0.9, 3.55, 0],
    [0, 0.7, 0],
    [2, 2.7, 0],
  ]) {
    expect(
      raceLineCrossings([frame, line([-3, y, z], [3, y, z])]).highlights
    ).toHaveLength(count);
  }
  expect(
    raceLineCrossings([gate, line([-1, 0, 1], [1, 0, 1])]).highlights
  ).toHaveLength(0);
});
