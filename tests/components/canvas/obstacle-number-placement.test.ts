import { describe, expect, it } from "vitest";
import {
  NUMBER_RADIUS,
  placeObstacleNumbers,
  type NumberedItem,
} from "@/components/canvas/editor/obstacle-number-placement";

const gate = (id: string, x: number, y = 0): NumberedItem => ({
  id,
  x,
  y,
  rotation: 0,
  bounds: { x: -8, y: -1, width: 16, height: 2 },
});
const place = (
  items: NumberedItem[],
  options: Partial<Parameters<typeof placeObstacleNumbers>[0]> = {}
) =>
  placeObstacleNumbers({
    items,
    lines: [],
    points: [],
    labels: [],
    scale: 1,
    ...options,
  });

describe("placeObstacleNumbers", () => {
  it("puts the number beside the gate, clear of the line and its waypoint", () => {
    const at = place([gate("a", 0)], {
      lines: [
        [
          { x: 0, y: -100 },
          { x: 0, y: 100 },
        ],
      ],
      points: [{ x: 0, y: 0 }],
    }).get("a")!;
    expect(Math.abs(at.x)).toBeGreaterThan(NUMBER_RADIUS + 3);
    expect(Math.abs(at.y)).toBeLessThan(1);
  });

  it("moves to the other side when a waypoint is in the way", () => {
    const at = place([gate("a", 0)], { points: [{ x: -23, y: 0 }] }).get("a")!;
    expect(Math.hypot(at.x + 23, at.y)).toBeGreaterThan(NUMBER_RADIUS + 7);
  });

  it("never lets numbers overlap and shows them all when zoomed in", () => {
    const items = Array.from({ length: 30 }, (_, i) =>
      gate(String(i), (i % 6) * 9, Math.floor(i / 6) * 9)
    );
    const far = place(items);
    expect(far.size).toBeLessThan(items.length);
    const spots = items.flatMap((item) => {
      const at = far.get(item.id);
      return at ? [{ x: item.x + at.x, y: item.y + at.y }] : [];
    });
    spots.forEach((a, i) =>
      spots.slice(i + 1).forEach((b) => {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(
          NUMBER_RADIUS * 2
        );
      })
    );
    expect(place(items, { scale: 8 }).size).toBe(items.length);
  });

  it("always numbers the selected item and leaves the others in place", () => {
    const items = Array.from({ length: 30 }, (_, i) =>
      gate(String(i), (i % 6) * 9, Math.floor(i / 6) * 9)
    );
    const before = place(items);
    const hidden = items.find((item) => !before.has(item.id))!;
    const after = place(
      items.map((item) => ({ ...item, keep: item === hidden, clear: 20 }))
    );
    expect(after.has(hidden.id)).toBe(true);
    const all = place(
      items.map((item) => (item === hidden ? { ...item, keep: true } : item))
    );
    for (const [id, at] of before) expect(all.get(id)).toEqual(at);
  });

  it("keeps the number of a flag on its own side of the line", () => {
    const line = [
      { x: 8, y: -100 },
      { x: 8, y: 100 },
    ];
    const flag = {
      ...gate("a", 0),
      rotation: 180,
      bounds: { x: -2, y: -2, width: 4, height: 4 },
    };
    const at = place([flag], { lines: [line] }).get("a")!;
    expect(at.x).toBeLessThan(0);
  });

  it("keeps clear of the start label", () => {
    const label = { x: -60, y: -10, width: 50, height: 20 };
    const at = place([gate("a", 0)], { labels: [label] }).get("a")!;
    expect(at.x).toBeGreaterThan(-NUMBER_RADIUS);
  });
});
