import { describe, expect, it } from "vitest";
import {
  getCone2DShape,
  getTower2DShape,
  getDiveGate2DShape,
  getDiveGateFrame,
  getFrameSymbol,
  getBarrierMarks,
  getFlag2DShape,
  getGate2DShape,
  getLadder2DShape,
  getStartFinish2DShape,
} from "@/lib/track/shape2d";
import { feetToMeters } from "@/lib/track/units";
import {
  createCatalogShapeDraft,
  MULTIGP_DIVE_GATE_7X6_ELEMENT_ID,
  MULTIGP_DOUBLE_GATE_TOWER_5X5_ELEMENT_ID,
  MULTIGP_LAUNCH_GATE_7X6_ELEMENT_ID,
  MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID,
  RACEGOW_GATE_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import type { DiveGateShape, GateShape, TowerShape } from "@/lib/types";

describe("track 2d shape helpers", () => {
  const ppm = 20;

  it("builds gate and ladder 2d metrics", () => {
    expect(
      getGate2DShape(
        {
          id: "gate-1",
          kind: "gate",
          x: 0,
          y: 0,
          rotation: 0,
          width: 2,
          height: 2,
        },
        ppm
      )
    ).toMatchObject({
      openingWidth: 40,
      // The 0.34 m panels stand outside the stated opening.
      width: expect.closeTo(53.6),
      depth: 4,
      color: "#3b82f6",
      variant: "frame-only",
    });

    expect(
      getLadder2DShape(
        {
          id: "ladder-1",
          kind: "ladder",
          x: 0,
          y: 0,
          rotation: 0,
          width: 2,
          height: 6,
          rungs: 3,
        },
        ppm
      )
    ).toMatchObject({
      width: expect.closeTo(53.6),
      color: "#14b8a6",
    });
    expect(
      getLadder2DShape(
        {
          id: "ladder-1",
          kind: "ladder",
          x: 0,
          y: 0,
          rotation: 0,
          width: 2,
          height: 6,
          rungs: 3,
        },
        ppm
      ).depth
    ).toBeCloseTo(4);
  });

  it("builds flag and cone bounds", () => {
    const flag = getFlag2DShape(
      { id: "flag-1", kind: "flag", x: 0, y: 0, rotation: 0, radius: 0.25 },
      ppm
    );
    const cone = getCone2DShape(
      { id: "cone-1", kind: "cone", x: 0, y: 0, rotation: 0, radius: 0.2 },
      ppm
    );

    expect(flag.radius).toBe(5);
    expect(flag.bounds.width).toBeGreaterThan(flag.radius * 2);
    expect(cone.radius).toBe(4);
    expect(cone.selectionRadius).toBeGreaterThan(cone.radius);
  });

  it("builds start-finish pads and dive gate metrics", () => {
    const startFinish = getStartFinish2DShape(
      {
        id: "start-1",
        kind: "startfinish",
        x: 0,
        y: 0,
        rotation: 0,
        width: 3,
      },
      ppm
    );
    const diveGate = getDiveGate2DShape(
      {
        id: "dive-1",
        kind: "divegate",
        x: 0,
        y: 0,
        rotation: 0,
        width: 2.8,
        tilt: 60,
      },
      ppm
    );

    expect(startFinish.pads).toHaveLength(4);
    expect(startFinish.totalWidth).toBe(60);
    expect(diveGate.size).toBe(56);
    expect(diveGate.visibleDepth).toBeGreaterThan(0);
    expect(diveGate.postRadius).toBeGreaterThan(0);
    if (diveGate.variant === "arch" || diveGate.variant === "launch") {
      throw new Error("expected a plain dive gate");
    }

    // The fabric and its white line stand outside the clear opening.
    const { fabric, trim } = getDiveGateFrame(diveGate);
    expect(fabric.width - fabric.strokeWidth).toBeCloseTo(diveGate.size);
    expect(trim.width - trim.strokeWidth).toBeCloseTo(diveGate.size);
    expect(fabric.depth - fabric.strokeWidth).toBeCloseTo(
      diveGate.visibleDepth
    );
  });

  it("uses catalog panel-frame dimensions for official gate 2d metrics", () => {
    const shape = createCatalogShapeDraft(
      MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID,
      {
        x: 0,
        y: 0,
        includeCatalogMetadata: true,
      }
    ) as GateShape;
    const gate = getGate2DShape(shape, ppm);

    expect(gate.variant).toBe("panel-frame");
    if (gate.variant !== "panel-frame") {
      throw new Error("expected panel-frame gate metrics");
    }
    expect(gate.openingWidth).toBeCloseTo(feetToMeters(5) * ppm);
    expect(gate.width).toBeCloseTo(feetToMeters(7) * ppm);
    expect(gate.panels.leftWidth).toBeCloseTo(feetToMeters(1) * ppm);
    expect(gate.panels.rightWidth).toBeCloseTo(feetToMeters(1) * ppm);
    expect(gate.panels.topColor).toBe("#202e5d");
    expect(gate.frame.placement).toBe("outer");
  });

  it("uses post-centre width and PVC fittings for the RaceGOW gate 2d metrics", () => {
    const shape = createCatalogShapeDraft(RACEGOW_GATE_ELEMENT_ID, {
      x: 0,
      y: 0,
      includeCatalogMetadata: true,
    }) as GateShape;
    const gate = getGate2DShape(shape, ppm);

    expect(gate.variant).toBe("pvc-set");
    if (gate.variant !== "pvc-set") {
      throw new Error("expected pvc-set gate metrics");
    }
    expect(gate.width).toBeCloseTo(0.6096 * ppm);
    expect(gate.openingWidth).toBeCloseTo(0.6096 * ppm);
    expect(gate.depth).toBeCloseTo(0.0213 * ppm);
    expect(gate.color).toBe("#f1f5f9");
    expect(gate.fittings.sleeveDiameter).toBeGreaterThan(gate.depth);
    expect(gate.outlineColor).not.toBe(gate.color);
  });

  it("uses one top-down footprint for stacked tower gates", () => {
    const shape = createCatalogShapeDraft(
      MULTIGP_DOUBLE_GATE_TOWER_5X5_ELEMENT_ID,
      {
        x: 0,
        y: 0,
        includeCatalogMetadata: true,
      }
    ) as TowerShape;
    const tower = getTower2DShape(shape, ppm);

    expect(tower.variant).toBe("panel-frame");
    if (tower.variant !== "panel-frame") {
      throw new Error("expected panel-frame tower metrics");
    }
    expect(tower.levelCount).toBe(2);
    expect(tower.openingWidth).toBeCloseTo(feetToMeters(5) * ppm);
    expect(tower.width).toBeCloseTo(feetToMeters(7) * ppm);
    expect(tower.totalDepth).toBe(tower.depth);

    const gate = getGate2DShape(
      createCatalogShapeDraft(MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID, {
        x: 0,
        y: 0,
        includeCatalogMetadata: true,
      }) as GateShape,
      ppm
    );
    expect(tower.depth).toBe(gate.depth);
  });

  it("uses a top-down footprint for the official MultiGP dive gate", () => {
    const shape = createCatalogShapeDraft(MULTIGP_DIVE_GATE_7X6_ELEMENT_ID, {
      x: 0,
      y: 0,
      includeCatalogMetadata: true,
    }) as DiveGateShape;
    const diveGate = getDiveGate2DShape(shape, ppm);

    expect(diveGate.variant).toBe("arch");
    if (diveGate.variant !== "arch") {
      throw new Error("expected arch dive gate metrics");
    }
    expect(diveGate.openingW).toBeCloseTo(feetToMeters(7) * ppm);
    expect(diveGate.sidePanelW).toBeCloseTo(feetToMeters(2) * ppm);
    expect(diveGate.pipeSegments).toHaveLength(2);
    expect(diveGate.couplerPoints).toHaveLength(4);
    expect(diveGate.bounds.width).toBeGreaterThan(diveGate.openingW);
    expect(diveGate.bounds.height).toBeGreaterThan(diveGate.openingDepth);
  });

  it("uses a top-down square footprint for the official MultiGP launch gate", () => {
    const shape = createCatalogShapeDraft(MULTIGP_LAUNCH_GATE_7X6_ELEMENT_ID, {
      x: 0,
      y: 0,
      includeCatalogMetadata: true,
    }) as DiveGateShape;
    const launchGate = getDiveGate2DShape(shape, ppm);

    expect(launchGate.variant).toBe("launch");
    if (launchGate.variant !== "launch") {
      throw new Error("expected launch gate metrics");
    }
    expect(launchGate.openingW).toBeCloseTo(feetToMeters(7) * ppm);
    expect(launchGate.openingDepth).toBeCloseTo(feetToMeters(6) * ppm);
    expect(launchGate.outerW).toBeCloseTo(feetToMeters(10) * ppm);
    expect(launchGate.outerDepth).toBeCloseTo(feetToMeters(10) * ppm);
    expect(launchGate.pipeSegments).toHaveLength(8);
    expect(launchGate.couplerPoints).toHaveLength(4);
    expect(launchGate.bounds.width).toBeGreaterThan(launchGate.openingW);
    expect(launchGate.bounds.height).toBeGreaterThan(launchGate.openingDepth);
  });

  it("marks every stacked opening on the bar of an upright frame", () => {
    const options = { width: 100, depth: 8, panelWidth: 14 };
    const gate = getFrameSymbol(options);
    expect(gate.posts).toEqual([]);
    expect(gate.barOpacity).toBe(1);
    expect(gate.openings).toHaveLength(1);

    const ladder = getFrameSymbol({ ...options, levels: 3, raised: true });
    expect(ladder.posts).toEqual([-50, 36]);
    expect(ladder.barOpacity).toBeLessThan(1);
    expect(ladder.openings).toHaveLength(3);
    expect(ladder.openings[0][0]).toBeGreaterThan(-36);
    expect(ladder.openings[2][1]).toBeLessThan(36);
  });

  it("keeps the marks of every barrier inside its bar", () => {
    for (const variant of ["banner", "hurdle", "fence", "net"] as const) {
      const { lines } = getBarrierMarks(variant, 60, 6);
      expect(lines.length).toBeGreaterThan(0);
      for (const value of lines.flat()) {
        expect(Math.abs(value)).toBeLessThanOrEqual(30);
      }
    }
  });
});
