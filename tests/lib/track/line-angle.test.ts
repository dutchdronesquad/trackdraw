import { expect, it } from "vitest";
import {
  openingAngleDifference,
  squareToLineRotation,
  standsAcrossLine,
} from "@/lib/track/line-angle";
import type { Shape } from "@/lib/types";

const line = {
  id: "line",
  kind: "polyline",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
  ],
} as Shape;

it("turns an opening square to the line that passes it", () => {
  expect(squareToLineRotation({ x: 5, y: 0.5 }, [line])).toBeCloseTo(90);
});

it("leaves an obstacle away from every line alone", () => {
  expect(squareToLineRotation({ x: 5, y: 3 }, [line])).toBeNull();
  expect(squareToLineRotation({ x: 5, y: 0 }, [])).toBeNull();
});

it("treats both sides of an opening as the same angle", () => {
  expect(openingAngleDifference(90, 270)).toBe(0);
  expect(openingAngleDifference(-5, 5)).toBe(10);
  expect(openingAngleDifference(179, 1)).toBe(2);
});

it("does not turn markers that stand beside the line", () => {
  expect(standsAcrossLine("gate")).toBe(true);
  expect(standsAcrossLine("flag")).toBe(false);
});
