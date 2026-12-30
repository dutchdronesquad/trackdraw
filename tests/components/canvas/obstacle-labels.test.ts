import { expect, it } from "vitest";
import { placeObstacleLabels } from "@/components/canvas/editor/obstacle-labels";

function gate(number: number, x = 0) {
  return {
    id: String(number),
    number,
    x,
    y: -16,
    anchor: { x, y: 0 },
    active: false,
  };
}

it("reserves the active passage, points and previously placed badges in screen pixels", () => {
  const gates = [gate(10), gate(11, 12)];
  const control = { x: 0, y: -20, radius: 10 };
  const placed = placeObstacleLabels(gates, [control], 1, gates[1].anchor);
  expect(placed.map((l) => l.number)).toEqual([11, 10]);
  expect(placed[0].active).toBe(true);
  for (const p of placed)
    expect(Math.hypot(p.x, p.y + 20)).toBeGreaterThanOrEqual(22);
  expect(
    Math.hypot(placed[0].x - placed[1].x, placed[0].y - placed[1].y)
  ).toBeGreaterThanOrEqual(24);
});

it("reveals crowded numbers without mutating their order or identities", () => {
  const gates = Array.from({ length: 8 }, (_, i) => gate(i + 1, i * 2));
  const fit = placeObstacleLabels(gates, [], 1);
  expect(fit.length).toBeLessThan(8);
  const hidden = gates.find((g) => !fit.some((l) => l.id === g.id))!;
  expect(
    placeObstacleLabels(
      gates.map((g) => ({ ...g, active: g === hidden })),
      [],
      1
    )[0].number
  ).toBe(hidden.number);
  expect(placeObstacleLabels(gates, [], 14).map((g) => g.number)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8,
  ]);
  expect(gates.map((g) => g.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

it("keeps the direction beside the same number for both visits and clear of controls", () => {
  for (const angle of [45, 135]) {
    const ladder = gate(5);
    const [badge] = placeObstacleLabels(
      [ladder],
      [],
      1,
      ladder.anchor,
      (point) => point.x >= -4,
      angle
    );
    expect(badge).toMatchObject({ number: 5, active: true, direction: angle });
    expect(badge.x - 8).toBeGreaterThanOrEqual(-4);
  }
});
