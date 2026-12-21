import { describe, expect, it } from "vitest";
import { snapRotationDegrees } from "@/components/canvas/preview3d/math";

describe("3D compass", () => {
  it.each([
    [7.49, 0],
    [7.5, 15],
    [104, 105],
    [-12, -15],
    [357, 360],
    [375, 375],
  ])("snaps %d° to %d°", (input, expected) => {
    expect(snapRotationDegrees(input)).toBe(expected);
  });
  it("keeps off-grid inspector degrees with Shift", () => {
    expect(snapRotationDegrees(103.8, true)).toBe(104);
    expect(snapRotationDegrees(-2, true)).toBe(-2);
  });
});
