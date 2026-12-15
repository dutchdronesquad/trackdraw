import { createShapeForTool } from "@/lib/editor/tool-registry";
import { describe, expect, it } from "vitest";
import { shapesTranslate as t } from "../../helpers/shapes-translate";
import {
  createDefaultDesign,
  normalizeDesign,
  normalizeShape,
  serializeDesign,
} from "@/lib/track/design";
import { applyShapePatch } from "@/lib/editor/shape-mutations";
import { buildCatalogTypePatch } from "@/lib/editor/catalog-type-patch";
import {
  createCatalogShapeDraft,
  TINYWHOOP_SQUARE_GATE_ELEMENT_ID,
  TINYWHOOP_HOOP_ELEMENT_ID,
  TINYWHOOP_HEXAGON_ELEMENT_ID,
  TRACKDRAW_GATE_ELEMENT_ID,
  RACEGOW_GATE_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import { getGate2DShape } from "@/lib/track/shape2d";
import { getGeneratedRouteProfile } from "@/lib/track/items/registry";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import { formatFrameGateMeasurements } from "@/lib/track/frame-gate-measurements";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import { addGateSceneShapes } from "@/lib/export/flythrough/gate";
import { gateToSvg } from "@/lib/export/svg/gate";
import type { GateShape } from "@/lib/types";
import * as THREE from "three";

const gate = (frameProfile: GateShape["frameProfile"] = "hoop"): GateShape => ({
  kind: "gate",
  id: "practice",
  x: 2,
  y: 3,
  rotation: 30,
  width: 0.6,
  height: 0.6,
  thick: 0.03,
  elevation: 0.4,
  frameProfile,
});

describe("Tiny Whoop frame gates", () => {
  it.each([
    [TINYWHOOP_SQUARE_GATE_ELEMENT_ID, "rectangle", 0.5],
    [TINYWHOOP_HOOP_ELEMENT_ID, "hoop", 0.5],
    [TINYWHOOP_HEXAGON_ELEMENT_ID, "hexagon", 0.6],
  ] as const)(
    "places %s with editable practice dimensions",
    (id, profile, size) => {
      const draft = createCatalogShapeDraft(id, {
        x: 1,
        y: 2,
        includeCatalogMetadata: true,
      });
      expect(draft).toMatchObject({
        kind: "gate",
        frameProfile: profile,
        width: size,
        height: size,
        thick: 0.03,
        elevation: 0.03,
      });
    }
  );

  it("keeps the selected frame identity when placing through the real editor tool", () => {
    const draft = createShapeForTool(
      "gate",
      { x: 2, y: 3 },
      { activePlacementElementId: { gate: TINYWHOOP_HEXAGON_ELEMENT_ID } }
    );
    expect(draft).toMatchObject({
      frameProfile: "hexagon",
      meta: { catalog: { elementId: TINYWHOOP_HEXAGON_ELEMENT_ID } },
    });
  });

  it.each(["hoop", "hexagon"] as const)(
    "preserves the regular %s after width or height transforms",
    (profile) => {
      const shape = gate(profile);
      applyShapePatch(shape, { height: 0.9 });
      expect(shape.width).toBe(0.9);
      expect(shape.height).toBe(0.9);
      applyShapePatch(shape, { width: 0.75, height: 4 });
      expect(shape.width).toBe(0.75);
      expect(shape.height).toBe(0.75);
      expect(normalizeShape({ ...shape, height: 3 })).toMatchObject({
        width: 0.75,
        height: 0.75,
      });
    }
  );

  it("keeps independent rectangle dimensions and protects the floor clearance when thickness changes", () => {
    const shape = gate("rectangle");
    applyShapePatch(shape, {
      width: 1,
      height: 0.5,
      thick: 0.5,
      elevation: 0.2,
    });
    expect(shape).toMatchObject({
      width: 1,
      height: 0.5,
      thick: 0.5,
      elevation: 0.5,
    });
  });

  it("clears frame behavior when switching to existing gates and keeps their geometry unchanged", () => {
    for (const id of [
      TRACKDRAW_GATE_ELEMENT_ID,
      RACEGOW_GATE_ELEMENT_ID,
    ] as const) {
      const shape = gate();
      const patch = buildCatalogTypePatch(shape, id);
      expect(patch).not.toBeNull();
      applyShapePatch(shape, patch!);
      expect(shape.frameProfile).toBeUndefined();
      expect(shape.elevation).toBeUndefined();
      const baseline = createCatalogShapeDraft(id, {
        x: shape.x,
        y: shape.y,
        rotation: shape.rotation,
        includeCatalogMetadata: true,
      });
      if (baseline.kind !== "gate") throw new Error("Expected a gate");
      expect(getGate2DShape(shape, 20)).toEqual(
        getGate2DShape(baseline as GateShape, 20)
      );
    }
  });

  it("aligns the edited footprint, SVG, elevation target and flythrough", async () => {
    const shape = gate("hexagon");
    applyShapePatch(shape, { width: 0.8, elevation: 1.2, rotation: 75 });
    const footprint = getGate2DShape(shape, 1);
    expect(footprint.width).toBeCloseTo(((0.8 + 0.06) * 2) / Math.sqrt(3));
    expect(gateToSvg(shape, 1)).toContain(`width="${footprint.width}"`);
    const route = getGeneratedRouteProfile(shape);
    expect(route?.getAnchor?.(shape)).toMatchObject({
      x: 2,
      y: 3,
      z: 1.6 - POLYLINE_3D_HEIGHT_OFFSET,
    });
    const scene = new THREE.Scene();
    await addGateSceneShapes(shape, scene);
    const group = scene.children[0] as THREE.Group;
    expect(group.rotation.y).toBeCloseTo((-(75 + 180) * Math.PI) / 180);
    const mesh = group.children[0] as THREE.Mesh;
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.min.y).toBeCloseTo(1.17);
    expect(mesh.geometry.boundingBox!.max.y).toBeCloseTo(2.03);
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });

  it("survives JSON round-trip and preserves the public frame capability and dimensions", () => {
    const design = createDefaultDesign();
    const shape = gate("hexagon");
    design.shapeOrder = [shape.id];
    design.shapeById = { [shape.id]: shape };
    const reopened = normalizeDesign(
      JSON.parse(JSON.stringify(serializeDesign(design)))
    );
    expect(reopened.shapeById[shape.id]).toMatchObject(shape);
    const snapshot = toViewerDesignSnapshot(reopened);
    expect(snapshot.design.shapes[0]).toMatchObject(shape);
    expect(snapshot.requiredViewer.capabilities).toContain(
      "shape:gate:closed-frame"
    );
    expect(formatFrameGateMeasurements(shape, "metric", t)).toContain(
      "flat-to-flat 0.6 m"
    );
    expect(formatFrameGateMeasurements(shape, "metric", t)).toContain(
      "floor to opening 0.4 m"
    );
  });
});
