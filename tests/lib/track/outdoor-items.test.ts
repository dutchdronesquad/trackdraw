import { afterEach, expect, it, vi } from "vitest";
import * as THREE from "three";
import { getShapeLocalBounds } from "@/components/canvas/renderers/shape-bounds";
import { getCourseFramingBounds } from "@/components/canvas/preview3d/framing-bounds";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import { createShapeForTool } from "@/lib/editor/tool-registry";
import { addFlythroughShapes } from "@/lib/export/flythroughSceneShapes";
import { getRequiredInventoryCounts } from "@/lib/planning/inventory";
import { buildSetupPlan } from "@/lib/planning/setup-estimate";
import { analyzeTrack } from "@/lib/track/analysis";
import { parseDesign, serializeDesignForShare } from "@/lib/track/design";
import { TRACKDRAW_FENCE_ELEMENT_ID } from "@/lib/track/elements/catalog";
import {
  isOutdoorContext,
  isNumberedTrackObstacle,
  surroundingsFirst,
} from "@/lib/track/items/registry";
import { plantGeometry } from "@/lib/track/plant-geometry";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import { viewerShapeSchema } from "@trackdraw/schema/snapshot/schema";
import { useEditor } from "@/store/editor";
import {
  resetEditorStore,
  runHistoryStep,
  gateDraft,
} from "../../helpers/editor-store";
import { shapesTranslate } from "../../helpers/shapes-translate";

const entries = getCatalogBrowserEntries(shapesTranslate, {
  typeGroup: "outdoor",
});
afterEach(() => vi.useRealTimers());
function placeAll() {
  const state = resetEditorStore();
  expect(entries.map(({ entry }) => entry.kind).sort()).toEqual([
    "barrier",
    "hedge",
    "tree",
  ]);
  return entries.map(({ entry, toolId }) => {
    const draft = createShapeForTool(
      toolId,
      { x: 10, y: 15 },
      { activePlacementElementId: { [toolId]: entry.id } }
    );
    if (!draft) throw Error(entry.id);
    return state.addShape(draft);
  });
}
it("keeps outdoor context separate from course fit, material counts and setup", () => {
  const ids = placeAll();
  const state = useEditor.getState();
  const fence = createShapeForTool(
    "barrier",
    { x: 5, y: 5 },
    { activePlacementElementId: { barrier: TRACKDRAW_FENCE_ELEMENT_ID } }
  )!;
  const regular = state.addShape(fence);
  const gate = state.addShape(gateDraft());
  const d = useEditor.getState().track.design;
  const course = [d.shapeById[regular], d.shapeById[gate]];
  const context = ids.map((id) => d.shapeById[id]);
  expect(isOutdoorContext(course[0])).toBe(false);
  expect(context.every(isOutdoorContext)).toBe(true);
  expect(context.some(isNumberedTrackObstacle)).toBe(false);
  expect(getRequiredInventoryCounts(d).barrier).toBe(1);
  expect(analyzeTrack(d).facts.material_item_count).toBe(2);
  expect(surroundingsFirst([...course, ...context])).toEqual([
    ...context,
    ...course,
  ]);
  const t = (key: string) => key;
  expect(buildSetupPlan(d, t, t)).toEqual(
    buildSetupPlan({ ...d, shapeOrder: [regular, gate] }, t, t)
  );
  expect(getCourseFramingBounds([...course, ...context], d.field)).toEqual(
    getCourseFramingBounds(course, d.field)
  );
  const portable = toViewerDesignSnapshot(d);
  expect(
    portable.design.shapes.filter((s) => s.kind === "barrier")
  ).toHaveLength(2);
  for (const plant of context.filter((s) => s.kind !== "barrier")) {
    expect(portable.design.shapes.some((s) => s.id === plant.id)).toBe(
      viewerShapeSchema.safeParse(plant).success
    );
  }
});
it("round-trips edits and matches rotated fly-through geometry to the plan", async () => {
  const ids = placeAll();
  for (const id of ids) {
    const state = useEditor.getState();
    const initial = state.track.design.shapeById[id];
    const size =
      initial.kind === "barrier" ? { width: 3 } : { length: 3, depth: 1 };
    const edit = { ...size, x: 7, y: 8, rotation: 90, height: 2 };
    state.clearHistory();
    vi.advanceTimersByTime(10);
    state.updateShape(id, edit);
    runHistoryStep(useEditor.temporal.getState().undo);
    expect(useEditor.getState().track.design.shapeById[id]).toMatchObject(
      initial
    );
    runHistoryStep(useEditor.temporal.getState().redo);
    const d = useEditor.getState().track.design;
    const item = d.shapeById[id];
    expect(item).toMatchObject(edit);
    for (const copy of [
      parseDesign(JSON.parse(JSON.stringify(serializeDesignForShare(d))))!,
      publicTeamSnapshot(d, "outdoor"),
    ]) {
      expect(copy.shapeById[id]).toMatchObject(edit);
      expect(isOutdoorContext(copy.shapeById[id])).toBe(true);
    }
    const bounds = getShapeLocalBounds(item, 100)!;
    const scene = new THREE.Scene();
    await addFlythroughShapes(scene, [item], []);
    const extent = new THREE.Box3()
      .setFromObject(scene)
      .getSize(new THREE.Vector3());
    expect(extent.x).toBeCloseTo(bounds.height / 100);
    expect(extent.z).toBeCloseTo(bounds.width / 100);
    expect(extent.y).toBeCloseTo(2);
    state.setShapesLocked([id], true);
    state.rotateShapes([id], 15);
    expect(useEditor.getState().track.design.shapeById[id].rotation).toBe(90);
  }
});
it.each(["tree", "hedge"] as const)(
  "reuses one bounded %s mesh across dimensions",
  (kind) => {
    const g = plantGeometry(kind);
    expect(g).toBe(plantGeometry(kind));
    expect(g.attributes.position.count / 3).toBeLessThan(400);
  }
);
