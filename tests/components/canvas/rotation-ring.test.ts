import {
  selectionRadius,
  taggedRadius,
  ringRadiusPx,
} from "@/components/canvas/editor/rotation-ring-size";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import { createShapeForTool } from "@/lib/editor/tool-registry";
import { shapesTranslate } from "../../helpers/shapes-translate";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import {
  drawRotationDial,
  flatDial,
  valuePosition,
  rotationDelta,
} from "@/components/canvas/editor/rotation-ring-display";
import { getPreviewRotationGuideDegrees } from "@/lib/track/orientation";

import { has3dRotateHandle } from "@/lib/track/items/registry";
import {
  groundRadius,
  RingProjection,
} from "@/components/canvas/editor/rotation-ring-projection";

function project(heading: number, offset = 0) {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 7, 7);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const dial = new RingProjection();
  dial.update(camera, 800, 800, 0, 0, offset, 2, heading);
  return { camera, dial };
}

describe("rotation ring", () => {
  it.each([
    [315, 30, 75],
    [15, 345, -30],
    [360, 375, 15],
    [-15, -375, 0],
  ])("takes the short arc from %d to %d", (start, end, expected) => {
    expect(rotationDelta(start, end)).toBe(expected);
  });
  it("keeps a precision lever at overview zoom and fits the active pane at detail zoom", () => {
    const phone = { width: 390, height: 844 };
    expect(ringRadiusPx(0, false, phone)).toBe(60);
    expect(ringRadiusPx(0, true, phone)).toBe(82);
    expect(ringRadiusPx(600, true, phone)).toBe(161);
    expect(ringRadiusPx(600, true, phone, 400)).toBeLessThan(161);
  });
  it.each(
    getCatalogBrowserEntries(shapesTranslate).filter(
      ({ entry }) => entry.kind !== "cone"
    )
  )("sizes $entry.id without changing during rotation", ({ entry, toolId }) => {
    const draft = createShapeForTool(
      toolId,
      { x: 0, y: 0 },
      { activePlacementElementId: { [toolId]: entry.id } }
    );
    if (!draft) throw Error(entry.id);
    const shape = { ...draft, id: entry.id };
    const r = selectionRadius(shape, 20);
    expect(r).toBeGreaterThan(0);
    expect(selectionRadius({ ...shape, rotation: 73 }, 20)).toBe(r);
    if (has3dRotateHandle(shape)) {
      const metres = groundRadius(shape);
      expect(metres).toBeGreaterThan(0);
      expect(groundRadius({ ...shape, rotation: 73 })).toBe(metres);
      const { camera, dial } = project(0);
      const focal = 400 * camera.projectionMatrix.elements[5];
      for (const depth of [1, 5, 50]) {
        camera.position.set(0, 0.075 + depth * 0.6, depth * 0.8);
        camera.lookAt(0, 0.075, 0);
        camera.updateMatrixWorld();
        const scale = focal / depth;
        const radius =
          ringRadiusPx(
            metres * scale,
            false,
            { width: 800, height: 800 },
            focal
          ) / scale;
        dial.update(camera, 800, 800, 0, 0, 0, radius, 0);
        for (let angle = 0; angle < 360; angle += 15) {
          const pt = dial.project(angle);
          expect(
            Math.max(Math.abs(pt.x - 400), Math.abs(pt.y - 400))
          ).toBeLessThanOrEqual(372.001);
        }
      }
    }
    for (const touch of [false, true]) {
      for (const pane of [
        { width: 320, height: 680 },
        { width: 720, height: 340 },
        { width: 1440, height: 900 },
      ]) {
        const limit = Math.min(pane.width, pane.height) / 2 - (touch ? 34 : 28);
        let last = 0;
        for (const zoom of [0.05, 0.18, 1, 2.5, 5, 12]) {
          const radius = ringRadiusPx(r * zoom, touch, pane);
          expect(radius).toBeGreaterThanOrEqual(last);
          expect(radius).toBeLessThanOrEqual(limit);
          expect(radius).toBeGreaterThanOrEqual(
            Math.min(limit, r * zoom + (touch ? 34 : 28))
          );
          last = radius;
        }
      }
    }
  });
  it("reserves the full level size tag at different zoom levels", () => {
    for (const scale of [0.5, 1, 5]) {
      const r = 20 * scale;
      const label = taggedRadius(r, 20, scale, "0.6 m × 1 m");
      expect(label).toBeCloseTo(Math.hypot(45.5, r + 25));
      expect(
        taggedRadius(r, 20, scale, "0.6 m across flats × 1 m")
      ).toBeGreaterThan(label);
    }
  });
  it("measures a flag from its mast to its tip", () => {
    const flag = {
      id: "flag",
      kind: "flag",
      radius: 0.2,
      x: 0,
      y: 0,
      rotation: 0,
    } as const;
    expect(selectionRadius(flag, 100)).toBeCloseTo(95);
    expect(selectionRadius({ ...flag, rotation: 45 }, 200)).toBeCloseTo(
      2 * selectionRadius(flag, 100)
    );
  });
  it.each([
    [4, 4, -1, 0],
    [386, 4, 0, -1],
    [386, 840, 1, 0],
    [4, 840, 0, 1],
    [190, 5, 0, -1],
  ])("keeps the angle clear of the grip near %d,%d", (x, y, nx, ny) => {
    const point = valuePosition({ x, y }, nx, ny, 110, {
      width: 390,
      height: 844,
    });
    expect(point.x).toBeGreaterThanOrEqual(55);
    expect(point.x).toBeLessThanOrEqual(335);
    expect(point.y).toBeGreaterThanOrEqual(14);
    expect(point.y).toBeLessThanOrEqual(830);
    expect(Math.abs(point.x - x) > 82 || Math.abs(point.y - y) > 41).toBe(true);
  });
  it("avoids the canvas rulers even when the grip points off the field", () => {
    const frame = { width: 1440, height: 900, inset: 24 };
    expect(
      valuePosition({ x: 10, y: 440 }, -1, 0, 100, frame).x
    ).toBeGreaterThanOrEqual(78);
    expect(
      valuePosition({ x: 650, y: 10 }, 0, -1, 100, frame).y
    ).toBeGreaterThanOrEqual(42);
  });
  it("uses the same clockwise headings in the flat dial", () => {
    const dial = flatDial({ x: 120, y: 120 }, 100, 90, 90);
    expect(dial.grip.x).toBeCloseTo(20);
    expect(dial.grip.y).toBeCloseTo(120);
    expect(dial.project(0).y).toBeCloseTo(220);
  });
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
