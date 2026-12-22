import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import {
  drawRotationDial,
  RingProjection,
  ringRadius,
  rotationDelta,
} from "@/components/canvas/editor/rotation-ring-display";
import { getPreviewRotationGuideDegrees } from "@/lib/track/orientation";

function project(heading: number, offset = 0) {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 7, 7);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const dial = new RingProjection();
  dial.update(camera, 800, 800, 0, 0, offset, 2, heading);
  return { camera, dial };
}

describe("3D rotation ring", () => {
  it.each([
    [315, 30, 75],
    [15, 345, -30],
    [360, 375, 15],
    [-15, -375, 0],
  ])("takes the short arc from %d to %d", (start, end, expected) => {
    expect(rotationDelta(start, end)).toBe(expected);
  });
  it.each([
    [8, 1440, 74],
    [90, 1440, 180],
    [240, 1440, 250],
    [240, 390, 147],
  ])(
    "limits the radius at %d px/m in a %d px pane",
    (scale, width, expected) => {
      expect(ringRadius(2, scale, width) * scale).toBeCloseTo(expected);
    }
  );
  it.each(["gate", "tower", "ladder", "divegate", "flag"] as const)(
    "projects the %s grip and dial in the same frame",
    (kind) => {
      const shape = {
        kind,
        x: 0,
        y: 0,
        id: "item",
        width: 2,
        rungs: 3,
        height: 2,
        radius: 0.25,
        rotation: 90,
        frontOffsetDeg: 15,
      };
      const offset = getPreviewRotationGuideDegrees(shape) - shape.rotation;
      const { camera, dial } = project(shape.rotation, offset);
      const a = ((kind === "flag" ? 15 : 105) * Math.PI) / 180;
      const expected = new Vector3(
        -2 * Math.sin(a),
        0.075,
        2 * Math.cos(a)
      ).project(camera);
      expect(dial.grip.x).toBeCloseTo(400 * (1 + expected.x));
      expect(dial.grip.y).toBeCloseTo(400 * (1 - expected.y));
      expect(dial.project(90)).toEqual(dial.grip);
      expect(dial.hitsGrip(dial.grip.x + 22, dial.grip.y - 22, true)).toBe(
        true
      );
      expect(dial.hitsGrip(dial.center.x, dial.center.y, true)).toBe(false);
    }
  );
  it("keeps the dial quiet at rest, shows the inspector heading on hover and leaves phone values to the bottom bar", () => {
    const { dial } = project(375);
    const fillText = vi.fn(),
      strokeText = vi.fn(),
      noop = () => {};
    const ctx = {
      fillText,
      strokeText,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      stroke: noop,
      arc: noop,
      fill: noop,
      save: noop,
      translate: noop,
      rotate: noop,
      scale: noop,
      quadraticCurveTo: noop,
      closePath: noop,
      restore: noop,
      roundRect: noop,
      measureText: () => ({ width: 30 }),
    } as unknown as CanvasRenderingContext2D;
    const idle = {
      heading: 375,
      delta: 30,
      dragging: false,
      fine: false,
      touch: false,
      hideLabel: false,
      dark: true,
      detail: 0,
      band: 0,
      chevrons: 0,
    };
    drawRotationDial(ctx, dial, idle);
    expect(fillText).not.toHaveBeenCalled();
    drawRotationDial(ctx, dial, { ...idle, detail: 1 });
    expect(fillText.mock.calls[0][0]).toBe("375°");
    expect(strokeText).not.toHaveBeenCalled();
    fillText.mockClear();
    drawRotationDial(ctx, dial, {
      ...idle,
      dragging: true,
      touch: true,
      hideLabel: true,
      detail: 1,
      band: 1,
    });
    expect(fillText.mock.calls.map(([text]) => text)).toEqual([
      "0°",
      "90°",
      "180°",
      "270°",
    ]);
  });
});
