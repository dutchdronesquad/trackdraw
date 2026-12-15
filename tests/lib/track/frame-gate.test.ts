import { describe, expect, it } from "vitest";
import { buildCatalogTypePatch } from "@/lib/editor/catalog-type-patch";
import { createShapeForTool } from "@/lib/editor/tool-registry";
import {
  createDefaultDesign,
  normalizeShape,
  parseDesign,
  serializeDesign,
} from "@/lib/track/design";
import {
  createCatalogShapeDraft,
  getTrackElementCatalogEntry,
  getTrackElementCatalogIdentity,
  RACEGOW_GATE_ELEMENT_ID,
  TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID,
  TINY_WHOOP_HOOP_ELEMENT_ID,
  TINY_WHOOP_SQUARE_GATE_ELEMENT_ID,
  TRACKDRAW_GATE_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import {
  getFrameGateBuildDetail,
  getFrameGateSizeLabel,
  getFrameProfilePatch,
} from "@/lib/track/frame-gate";
import { getTrackItemAdapterForShape } from "@/lib/track/items/registry";
import { getGate2DShape } from "@/lib/track/shape2d";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import type { GateShape, Shape, TrackDesign } from "@/lib/types";
import { shapesTranslate } from "../../helpers/shapes-translate";

function placeGate(entryId: Parameters<typeof createCatalogShapeDraft>[0]) {
  return {
    id: entryId,
    ...createCatalogShapeDraft(entryId, {
      x: 4,
      y: 6,
      includeCatalogMetadata: true,
    }),
  } as GateShape;
}

function withShapes(shapes: Shape[]): TrackDesign {
  const design = createDefaultDesign();
  return {
    ...design,
    shapeOrder: shapes.map((shape) => shape.id),
    shapeById: Object.fromEntries(shapes.map((shape) => [shape.id, shape])),
  };
}

describe("Tiny Whoop frame gate presets", () => {
  it("places the three presets as editable closed frames", () => {
    const square = placeGate(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID);
    const hoop = placeGate(TINY_WHOOP_HOOP_ELEMENT_ID);
    const hexagon = placeGate(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID);

    expect(square).toMatchObject({
      frameProfile: "rectangle",
      width: 0.5,
      height: 0.5,
      thick: 0.03,
      elevation: 0.15,
      color: "#3b82f6",
    });
    expect(hoop).toMatchObject({ frameProfile: "hoop", width: 0.5 });
    expect(hexagon).toMatchObject({ frameProfile: "hexagon", width: 0.6 });
    for (const id of [
      TINY_WHOOP_SQUARE_GATE_ELEMENT_ID,
      TINY_WHOOP_HOOP_ELEMENT_ID,
      TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID,
    ]) {
      expect(getTrackElementCatalogEntry(id)).toMatchObject({
        organization: "Tiny Whoop",
        editable: { color: true, dimensions: true },
      });
    }
  });

  it("keeps the catalog identity so the preset is known after placement", () => {
    const draft = createShapeForTool(
      "gate",
      { x: 1, y: 1 },
      { activePlacementElementId: { gate: TINY_WHOOP_HOOP_ELEMENT_ID } }
    );
    expect(getTrackElementCatalogIdentity(draft?.meta)?.elementId).toBe(
      TINY_WHOOP_HOOP_ELEMENT_ID
    );

    const generic = createShapeForTool(
      "gate",
      { x: 1, y: 1 },
      { activePlacementElementId: { gate: TRACKDRAW_GATE_ELEMENT_ID } }
    );
    expect(getTrackElementCatalogIdentity(generic?.meta)).toBeNull();
  });

  it("clears the frame when switching a frame gate to a post gate", () => {
    const hexagon = placeGate(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID);
    const patch = buildCatalogTypePatch(hexagon, RACEGOW_GATE_ELEMENT_ID);
    const next = { ...hexagon, ...patch } as GateShape;

    expect(next.frameProfile).toBeUndefined();
    expect(next.elevation).toBeUndefined();
    expect(getGate2DShape(next, 20).variant).toBe("pvc-set");
  });
});

describe("frame gate geometry in the editor", () => {
  it("draws the outer span as the 2D footprint", () => {
    const hexagon = placeGate(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID);
    const base = getGate2DShape(hexagon, 100);

    expect(base.variant).toBe("closed-frame");
    // 0.60 m flats plus a 0.03 m frame on each side, corner to corner.
    expect(base.width).toBeCloseTo(
      ((0.6 + 0.06) / Math.cos(Math.PI / 6)) * 100
    );
    expect(base.depth).toBeCloseTo(3);
  });

  it("aims the generated route at the centre of the opening", () => {
    const hoop = placeGate(TINY_WHOOP_HOOP_ELEMENT_ID);
    const anchor =
      getTrackItemAdapterForShape(hoop).generatedRoute?.getAnchor?.(hoop);

    expect(anchor?.x).toBe(4);
    expect(anchor?.y).toBe(6);
    expect(anchor?.z).toBeCloseTo(
      Math.max(0, 0.15 + 0.25 - POLYLINE_3D_HEIGHT_OFFSET)
    );
  });

  it("keeps a hoop round and a hexagon regular when switching profile", () => {
    const square = {
      ...placeGate(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID),
      width: 0.8,
      height: 0.4,
    };

    expect(getFrameProfilePatch(square, "hoop")).toMatchObject({
      frameProfile: "hoop",
      width: 0.8,
      height: 0.8,
    });
    expect(
      normalizeShape({ ...square, frameProfile: "hexagon" })
    ).toMatchObject({ width: 0.8, height: 0.8 });
  });

  it("never puts the opening below the frame", () => {
    const hoop = placeGate(TINY_WHOOP_HOOP_ELEMENT_ID);
    expect(
      normalizeShape({ ...hoop, thick: 0.05, elevation: 0.01 })
    ).toMatchObject({ elevation: 0.05 });
  });
});

describe("frame gate labels", () => {
  it("names the clear opening, flat to flat for a hexagon", () => {
    const label = (id: Parameters<typeof placeGate>[0]) =>
      getFrameGateSizeLabel(placeGate(id), "metric", shapesTranslate)?.text;

    expect(label(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID)).toBe("0.5 m × 0.5 m");
    expect(label(TINY_WHOOP_HOOP_ELEMENT_ID)).toBe("Ø 0.5 m");
    expect(label(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID)).toBe(
      "0.6 m across flats"
    );
    expect(
      getFrameGateSizeLabel(
        placeGate(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID),
        "imperial",
        shapesTranslate
      )?.text
    ).toBe("1.97 ft across flats");
  });
});

describe("frame gate build detail", () => {
  it("gives the crew floor height, outside size and hexagon points", () => {
    const detail = (gate: GateShape) =>
      getFrameGateBuildDetail(gate, "metric", shapesTranslate);

    expect(
      detail({
        ...placeGate(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID),
        width: 0.6,
        height: 0.5,
        thick: 0.03,
        elevation: 0.2,
      })
    ).toBe("Opening 0.2 m off the floor · outside 0.66 m × 0.56 m");
    expect(
      detail({
        ...placeGate(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID),
        width: 0.6,
        thick: 0.03,
        elevation: 0.25,
      })
    ).toBe(
      "0.69 m point to point · opening 0.25 m off the floor · outside 0.76 m × 0.66 m"
    );
    expect(
      detail({
        ...placeGate(TRACKDRAW_GATE_ELEMENT_ID),
        frameProfile: undefined,
      })
    ).toBeNull();
  });
});

describe("frame gate persistence", () => {
  it("survives a JSON round-trip and reports the viewer capability", () => {
    const shapes = [
      placeGate(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID),
      placeGate(TINY_WHOOP_HOOP_ELEMENT_ID),
      placeGate(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID),
    ];
    const design = withShapes(shapes);
    const reopened = parseDesign(
      JSON.parse(JSON.stringify(serializeDesign(design)))
    );

    for (const shape of shapes) {
      expect(reopened?.shapeById[shape.id]).toMatchObject({
        frameProfile: shape.frameProfile,
        width: shape.width,
        height: shape.height,
        thick: shape.thick,
        elevation: shape.elevation,
      });
    }

    const snapshot = toViewerDesignSnapshot(design);
    expect(snapshot.requiredViewer.capabilities).toEqual(
      expect.arrayContaining(["shape:gate:closed-frame", "catalog:tiny whoop"])
    );
    expect(snapshot.design.shapes[0]).toMatchObject({
      frameProfile: "rectangle",
      elevation: 0.15,
    });
  });

  it("leaves existing gates without a frame profile unchanged", () => {
    const gate: GateShape = {
      id: "g",
      kind: "gate",
      x: 0,
      y: 0,
      rotation: 0,
      width: 2,
      height: 2,
    };
    expect(normalizeShape(gate)).not.toHaveProperty("frameProfile");
    expect(
      toViewerDesignSnapshot(withShapes([gate])).requiredViewer.capabilities
    ).not.toContain("shape:gate:closed-frame");
  });
});
