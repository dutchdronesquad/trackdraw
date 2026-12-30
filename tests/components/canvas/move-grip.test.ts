import { describe, expect, it } from "vitest";
import {
  hasMoveGripRoom,
  moveGripHitSize,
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
  shown: true,
  rim: circle(120),
  rotateGrip: { x: 320, y: 200, half: 20 },
  handles: [],
};

describe("room for the move grip", () => {
  it("has a touch target of at least 44 pixels", () => {
    expect(moveGripHitSize(true)).toBeGreaterThanOrEqual(44);
    expect(hasMoveGripRoom(base)).toBe(true);
    expect(hasMoveGripRoom({ ...base, touch: true })).toBe(true);
  });

  it("gives way to the ring when the obstacle is small on screen", () => {
    expect(hasMoveGripRoom({ ...base, rim: circle(25) })).toBe(false);
    expect(
      hasMoveGripRoom({
        ...base,
        rotateGrip: { x: 230, y: 200, half: 20 },
      })
    ).toBe(false);
  });

  it("gives way to the height and tilt handles", () => {
    const handles = [{ x: 240, y: 200, radius: 30 }];
    expect(hasMoveGripRoom({ ...base, handles })).toBe(false);
    expect(
      hasMoveGripRoom({ ...base, handles: [{ ...handles[0], x: 300 }] })
    ).toBe(true);
  });

  it.each([
    { x: 10, y: 200, z: 0.9 },
    { x: 200, y: 395, z: 0.9 },
    { x: 200, y: 200, z: 1.2 },
    { x: Number.NaN, y: Number.NaN, z: Number.NaN },
  ])("disappears at the edge or behind the camera: %o", (center) => {
    expect(hasMoveGripRoom({ ...base, center })).toBe(false);
  });

  it("returns a little later than it leaves", () => {
    const rotateGrip = { x: 240, y: 200, half: 20 };
    expect(hasMoveGripRoom({ ...base, rotateGrip })).toBe(true);
    expect(hasMoveGripRoom({ ...base, rotateGrip, shown: false })).toBe(false);
  });
});

it("writes distances in the current units", () => {
  expect(formatMoveValue(2, "metric", true)).toBe("+2 m");
  expect(formatMoveValue(-1.25, "metric", true)).toBe("\u22121.25 m");
  expect(formatMoveValue(1, "imperial", true)).toBe("+3.28 ft");
  expect(formatMoveValue(0.001, "metric", true)).toBe("0 m");
  expect(formatMoveValue(12, "metric", false)).toBe("12 m");
});
