// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { addLadderSceneShapes } from "@/lib/export/flythrough/ladder";
import { ladderToSvg } from "@/lib/export/svg/ladder";
import { getLadder2DShape } from "@/lib/track/shape2d";
import {
  createDefaultDesign,
  getDesignShapes,
  normalizeDesign,
  serializeDesign,
  serializeDesignForShare,
} from "@/lib/track/design";
import {
  createCatalogShapeDraft,
  TRACKDRAW_LADDER_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import { loadProject, saveProjectWithResult } from "@/lib/projects";
import { createMemoryStorage } from "../../helpers/storage";
import type { LadderShape } from "@/lib/types";

const ladder: LadderShape = {
  id: "ladder",
  kind: "ladder",
  x: 4,
  y: 6,
  rotation: 0,
  width: 2,
  height: 10,
  rungs: 2,
  elevation: 4,
  thick: 0.4,
};
beforeEach(() => vi.stubGlobal("localStorage", createMemoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("custom ladder geometry and persistence", () => {
  it("uses custom thickness in 2D and SVG while retaining legacy defaults", () => {
    expect(getLadder2DShape(ladder, 20).depth).toBe(8);
    const svg = ladderToSvg(ladder, 20);
    // One white line per opening, on a lighter bar because the ladder is raised.
    expect(svg.match(/<line /g)).toHaveLength(2);
    expect(svg).toContain('fill-opacity="0.45"');
    expect(svg).toMatch(/width="13\.6/);
    const { thick: _thick, ...legacy } = ladder;
    expect(getLadder2DShape(legacy, 20).depth).toBe(4);
  });
  it.each([1, 2, 3])(
    "builds %i elevated 3D openings with the custom frame thickness",
    async (rungs) => {
      const scene = new THREE.Scene();
      await addLadderSceneShapes({ ...ladder, rungs }, scene);
      const group = scene.children[0];
      expect(group.position.toArray()).toEqual([4, 0, 6]);
      const frame = group.children.find((child) => child.children.length > 0)!;
      expect(frame.position.y).toBe(4);
      const body = frame.children[0] as THREE.Mesh<THREE.ExtrudeGeometry>;
      const { shapes } = body.geometry.parameters;
      expect([shapes].flat()[0].holes).toHaveLength(rungs);
      body.geometry.computeBoundingBox();
      const { min, max } = body.geometry.boundingBox!;
      expect(max.z - min.z).toBeCloseTo(0.4);
      // The 0.68 m panels surround the stated 2 x 10 m.
      expect(max.x - min.x).toBeCloseTo(2 + 0.68 * 2);
      expect(max.y).toBeCloseTo(10 + 0.68);
    }
  );
  it.each([1, 2])(
    "preserves %i gates and dimensions through project, JSON and share round trips",
    (rungs) => {
      const shape = { ...ladder, rungs };
      const design = {
        ...createDefaultDesign(),
        shapeOrder: [shape.id],
        shapeById: { [shape.id]: shape },
      };
      expect(saveProjectWithResult(design).ok).toBe(true);
      expect(getDesignShapes(loadProject(design.id)!)[0]).toMatchObject(shape);
      for (const serialized of [
        serializeDesign(design),
        serializeDesignForShare(design),
      ]) {
        const imported = normalizeDesign(
          JSON.parse(JSON.stringify(serialized))
        );
        expect(getDesignShapes(imported)[0]).toMatchObject(shape);
      }
    }
  );
  it("still places new custom ladders with three gates", () => {
    expect(
      createCatalogShapeDraft(TRACKDRAW_LADDER_ELEMENT_ID, { x: 0, y: 0 })
    ).toMatchObject({ rungs: 3, height: 6 });
  });
});
