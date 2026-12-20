import {
  getToolMobileLabel,
  type EditorTool,
  type Translate,
} from "@/lib/editor/tool-registry";

export function getEditorMobilePanelsViewModel(options: {
  activePresetLabel?: string | null;
  activeTool: EditorTool;
  mobileMultiSelectEnabled: boolean;
  readOnly: boolean;
  selectedCount: number;
  t: Translate;
  tab: "2d" | "3d";
}) {
  const {
    activePresetLabel,
    activeTool,
    mobileMultiSelectEnabled,
    readOnly,
    selectedCount,
    t,
    tab,
  } = options;

  return {
    mobileStatusTitle: mobileMultiSelectEnabled
      ? t("mobileStatus.multiSelect")
      : t("mobileStatus.tool"),
    mobileStatusValue:
      selectedCount > 0
        ? t("mobileStatus.itemsCount", { count: selectedCount })
        : activeTool === "preset" && activePresetLabel
          ? activePresetLabel
          : getToolMobileLabel(activeTool, t),
    showQuickAdjustOverlay:
      !readOnly &&
      tab === "2d" &&
      selectedCount === 1 &&
      !mobileMultiSelectEnabled &&
      activeTool !== "polyline",
  };
}
