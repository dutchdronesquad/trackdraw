import { describe, expect, it } from "vitest";
import {
  moveGripHitSize,
  placeMoveGrip,
  type MoveGripSpot,
} from "@/components/canvas/editor/move-grip-fit";
import { formatMoveValue } from "@/components/canvas/editor/move-grip-display";

const circle = (radius: number) =>
  Array.from({ length: 72 }, (_, i) => ({
    x: 200 + Math.cos((i * Math.PI) / 36) * radius,
    y: 200 + Math.sin((i * Math.PI) / 36) * radius,
  }));
const base = {
  center: { x: 200, y: 200, z: 0.9 },
  frame: { width: 400, height: 400 },
  touch: false,
  rim: circle(120),
  rotateGrip: { x: 320, y: 200, half: 20 },
  handles: [],
};

const place = (
  scene: Partial<Parameters<typeof placeMoveGrip>[0]> = {},
  previous: MoveGripSpot | null = null
) => placeMoveGrip({ ...base, ...scene }, previous);

describe("place of the move grip", () => {
  it("sits in the centre with a touch target of at least 44 pixels", () => {
    expect(moveGripHitSize(true)).toBeGreaterThanOrEqual(44);
    expect(place()).toEqual({ x: 200, y: 200, spot: "center" });
    expect(place({ touch: true })?.spot).toBe("center");
  });

  it.each([true, false])(
    "moves beside a small ring, away from the rotate grip (touch %s)",
    (touch) => {
      const rim = circle(25);
      const half = moveGripHitSize(touch) / 2;
      const left = place({
        touch,
        rim,
        rotateGrip: { x: 235, y: 200, half: 26 },
      });
      expect(left?.spot).toBe("left");
      // Clear of the ring and its tolerance.
      expect(left!.x + half).toBeLessThan(175 - (touch ? 13 : 8));
      expect(
        place({ touch, rim, rotateGrip: { x: 165, y: 200, half: 26 } })?.spot
      ).toBe("right");
    }
  );

  it("avoids height and tilt handles, panels and the edge", () => {
    const rim = circle(25);
    const small = { rim, rotateGrip: { x: 200, y: 235, half: 20 } };
    expect(place(small)?.spot).toBe("left");
    expect(
      place({ ...small, handles: [{ x: 130, y: 200, radius: 20 }] })?.spot
    ).toBe("right");
    expect(place({ ...small, isCovered: ({ x }) => x < 200 })?.spot).toBe(
      "right"
    );
    expect(
      place({
        center: { x: 30, y: 200, z: 0.9 },
        rim: rim.map(({ x, y }) => ({ x: x - 170, y })),
        rotateGrip: { x: 30, y: 235, half: 20 },
      })?.spot
    ).toBe("right");
  });

  it("stays on its side while the camera turns", () => {
    const rim = circle(25);
    const rotateGrip = { x: 199, y: 235, half: 20 };
    expect(place({ rim, rotateGrip })?.spot).toBe("right");
    expect(place({ rim, rotateGrip }, "left")?.spot).toBe("left");
  });

  it("returns to the centre a little later than it leaves", () => {
    const rotateGrip = { x: 240, y: 200, half: 20 };
    const rim = circle(48);
    expect(place({ rim, rotateGrip }, "center")?.spot).toBe("center");
    expect(place({ rim, rotateGrip }, "left")?.spot).toBe("left");
  });

  it.each([
    { x: -5, y: 200, z: 0.9 },
    { x: 200, y: 405, z: 0.9 },
    { x: 200, y: 200, z: 1.2 },
    { x: Number.NaN, y: Number.NaN, z: Number.NaN },
  ])("disappears when the obstacle is out of view: %o", (center) => {
    expect(place({ center })).toBeNull();
  });
});

it("writes distances in the current units", () => {
  expect(formatMoveValue(2, "metric", true)).toBe("+2 m");
  expect(formatMoveValue(-1.25, "metric", true)).toBe("\u22121.25 m");
  expect(formatMoveValue(1, "imperial", true)).toBe("+3.28 ft");
  expect(formatMoveValue(0.001, "metric", true)).toBe("0 m");
  expect(formatMoveValue(12, "metric", false)).toBe("12 m");
});
