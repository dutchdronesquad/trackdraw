import { describe, expect, it } from "vitest";
import { getEditorMobilePanelsViewModel } from "@/lib/editor/mobile/view-model";
import { shapesTranslate } from "../../../helpers/shapes-translate";

describe("editor mobile view model", () => {
  it("shows selected-count status over tool labels", () => {
    const result = getEditorMobilePanelsViewModel({
      activePresetLabel: "Preset A",
      activeTool: "gate",
      mobileMultiSelectEnabled: false,
      readOnly: false,
      selectedCount: 3,
      tab: "2d",
      t: shapesTranslate,
    });

    expect(result.mobileStatusTitle).toBe("Tool");
    expect(result.mobileStatusValue).toBe("3 items");
    expect(result.showQuickAdjustOverlay).toBe(false);
  });

  it("shows preset labels and hides quick adjustments while drawing", () => {
    const result = getEditorMobilePanelsViewModel({
      activePresetLabel: "Open practice",
      activeTool: "preset",
      mobileMultiSelectEnabled: false,
      readOnly: false,
      selectedCount: 0,
      tab: "2d",
      t: shapesTranslate,
    });

    expect(result.mobileStatusValue).toBe("Open practice");

    const pathResult = getEditorMobilePanelsViewModel({
      activePresetLabel: null,
      activeTool: "polyline",
      mobileMultiSelectEnabled: false,
      readOnly: false,
      selectedCount: 1,
      tab: "2d",
      t: shapesTranslate,
    });

    expect(pathResult.showQuickAdjustOverlay).toBe(false);
  });

  it("hides editing overlays in read-only, 3d, or multi-select states", () => {
    expect(
      getEditorMobilePanelsViewModel({
        activePresetLabel: null,
        activeTool: "polyline",
        mobileMultiSelectEnabled: false,
        readOnly: true,
        selectedCount: 1,
        tab: "2d",
        t: shapesTranslate,
      }).showQuickAdjustOverlay
    ).toBe(false);

    expect(
      getEditorMobilePanelsViewModel({
        activePresetLabel: null,
        activeTool: "gate",
        mobileMultiSelectEnabled: true,
        readOnly: false,
        selectedCount: 1,
        tab: "2d",
        t: shapesTranslate,
      }).showQuickAdjustOverlay
    ).toBe(false);

    expect(
      getEditorMobilePanelsViewModel({
        activePresetLabel: null,
        activeTool: "gate",
        mobileMultiSelectEnabled: false,
        readOnly: false,
        selectedCount: 1,
        tab: "3d",
        t: shapesTranslate,
      }).showQuickAdjustOverlay
    ).toBe(false);
  });
});
