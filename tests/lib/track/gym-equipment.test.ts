import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { getShapeLocalBounds } from "@/components/canvas/renderers/shape-bounds";
import { addGymSceneShape } from "@/lib/export/flythrough/gym-equipment";
import { gymToSvg } from "@/lib/export/svg/gym-equipment";
import { createStarterLayoutDesign } from "@/lib/planning/starter-layouts";
import { buildSetupPlan } from "@/lib/planning/setup-estimate";
import { getRequiredInventoryCounts } from "@/lib/planning/inventory";
import { parseDesign, serializeDesignForShare } from "@/lib/track/design";
import { getGeneratedRouteProfile } from "@/lib/track/items/registry";
import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import { trackCheck } from "@/lib/track/track-check";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import { shapeFitsField } from "@/lib/track/field-bounds";
import { analyzeTrack } from "@/lib/track/analysis";

describe("Tiny Whoop gym", () => {
  it("counts equipment for setup only and fits the entire starter circuit inside the measured court", () => {
    const design = createStarterLayoutDesign("tiny-whoop-gym")!;
    expect(design.field).toMatchObject({
      width: 22.3,
      height: 15.4,
      ceilingHeight: 5.5,
    });
    expect(getRequiredInventoryCounts(design)).toMatchObject({
      gymbench: 1,
      vaultingbox: 1,
      tunnel: 1,
      gate: 5,
    });
    expect(trackCheck(design, 0.5).issues).toEqual([]);
    const shared = publicTeamSnapshot(design, "gym");
    for (const shape of Object.values(design.shapeById)) {
      if (shape.kind === "gate")
        expect(shared.shapeById[shape.id]).toMatchObject({
          frameProfile: shape.frameProfile,
        });
      if (shape.kind === "tunnel")
        expect(shared.shapeById[shape.id]).toMatchObject({
          length: shape.length,
          profile: shape.profile,
        });
    }
    const numbers = getObstacleNumberMap(design);
    expect(numbers.size).toBe(6);
    const { steps } = buildSetupPlan(
      design,
      (k) => k,
      (k) => k
    );
    for (const shape of Object.values(design.shapeById)) {
      expect(shapeFitsField(shape, design.field)).toBe(true);
      if (shape.kind !== "gymbench" && shape.kind !== "vaultingbox") continue;
      expect(numbers.has(shape.id)).toBe(false);
      expect(getGeneratedRouteProfile(shape)).toBeNull();
      expect(steps.find((step) => step.id === shape.id)).toMatchObject({
        obstacleNumber: null,
        sizeLabel:
          shape.kind === "gymbench"
            ? "3 m × 0.26 m × 0.32 m"
            : "1.47 m × 0.74 m × 1.1 m",
      });
    }
  });
  it.each(["gymbench", "vaultingbox"] as const)(
    "keeps %s edits in JSON, read-only sharing, setup, SVG and 3D",
    (kind) => {
      const design = createStarterLayoutDesign("tiny-whoop-gym")!;
      const item = Object.values(design.shapeById).find(
        (s) => s.kind === kind
      )!;
      if (item.kind !== "gymbench" && item.kind !== "vaultingbox")
        throw Error("missing equipment");
      const edits = {
        x: 7,
        y: 6,
        rotation: 90,
        length: 2.4,
        depth: 0.5,
        height: 0.8,
      };
      Object.assign(item, edits);
      expect(getShapeLocalBounds(item, 100)).toEqual({
        x: -120,
        y: -25,
        width: 240,
        height: 50,
      });
      expect(gymToSvg(item, 100)).toContain("rotate(90)");
      expect(
        parseDesign(JSON.parse(JSON.stringify(serializeDesignForShare(design))))
          ?.shapeById[item.id]
      ).toMatchObject(edits);
      expect(
        publicTeamSnapshot(design, "public").shapeById[item.id]
      ).toMatchObject(edits);
      expect(
        analyzeTrack(design).facts.materials.find((m) => m.kind === kind)
          ?.stored_dimensions
      ).toMatchObject({ length: 2.4, depth: 0.5, height: 0.8 });
      const scene = new THREE.Scene();
      addGymSceneShape(item, scene);
      expect(scene.children).toHaveLength(1);
      const bounds = new THREE.Box3().setFromObject(scene);
      expect(bounds.min.y).toBeCloseTo(0);
      expect(bounds.max.y).toBeCloseTo(0.8);
      expect(bounds.min.x).toBeCloseTo(6.75);
      expect(bounds.max.z).toBeCloseTo(7.2);
    }
  );
  it("keeps the portable v1 viewer compatible without mutating native equipment", () => {
    const d = createStarterLayoutDesign("tiny-whoop-gym")!;
    const faces = toViewerDesignSnapshot(d).design.shapes.filter(
      (s) => s.kind === "barrier"
    );
    expect(faces).toHaveLength(8);
    expect(new Set(faces.map((f) => f.id)).size).toBe(8);
    expect(faces[0]).toMatchObject({ width: 3, height: 0.32, rotation: 90 });
    expect(d.shapeById[faces[0].id].kind).toBe("gymbench");
  });
});
