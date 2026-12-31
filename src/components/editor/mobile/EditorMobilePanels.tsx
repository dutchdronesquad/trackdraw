import { useCallback } from "react";
import { Columns2, Globe, Rows2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { EnvironmentPicker } from "@/components/canvas/preview3d/presentation-control";
import { OverlayToggle } from "@/components/canvas/preview3d/overlay-toggle";
import Inspector from "@/components/inspector/Inspector";
import { MobileDrawer } from "@/components/MobileDrawer";
import { ViewControls } from "@/components/editor/mobile/ViewControls";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import type { EditorTool } from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { useHiddenLine } from "../RouteSuggestion";
import type { SplitViewOption } from "../ViewModeSwitch";
import { MobileDock } from "./dock/MobileDock";
import type { DockControls } from "./dock/types";
import { MobileCatalog } from "./MobileCatalog";

export type EditorViewportTab = "2d" | "3d";

interface EditorMobilePanelsProps {
  hasPath: boolean;
  landscape: boolean;
  mobileInspectorOpen: boolean;
  mobileMultiSelectEnabled: boolean;
  snapEnabled: boolean;
  mobileObstacleNumbersEnabled: boolean;
  mobileRulersEnabled: boolean;
  mobileFlyModeActive: boolean;
  mobileToolsOpen: boolean;
  mobileViewOpen: boolean;
  saveStatusLabel: string;
  splitView?: SplitViewOption;
  tab: EditorViewportTab;
  canRedo: boolean;
  canUndo: boolean;
  onCloseInspector: () => void;
  onFitView: () => void;
  onDeleteSelection: () => void;
  onGroupSelection: () => void;
  onDuplicateSelection: () => void;
  onExitMobileMultiSelect: () => void;
  onFinishDrawing: (closed?: boolean) => void;
  onCancelDrawing: () => void;
  onRedo: () => void;
  onToggleSelectionLock: () => void;
  onOpenAppMenu?: () => void;
  onOpenInspector: () => void;
  onOpenTools: () => void;
  onOpenView: () => void;
  onResumeSelectedPath: (shapeId?: string) => void;
  onSetMobileRulersEnabled: (enabled: boolean) => void;
  onSetMobileObstacleNumbersEnabled: (enabled: boolean) => void;
  onToggleSnapEnabled: () => void;
  onSelectPlacementElement: (
    tool: EditorTool,
    entryId: TrackElementCatalogId
  ) => void;
  onSelectTool: (tool: EditorTool) => void;
  onSetMobileToolsOpen: (open: boolean) => void;
  onSetMobileViewOpen: (open: boolean) => void;
  onStartFlyThrough: () => void;
  onStartMultiSelect: (shapeId: string) => void;
  onUngroupSelection: () => void;
  onUndo: () => void;
  onTabChange: (tab: EditorViewportTab) => void;
}

export function EditorMobilePanels({
  hasPath,
  landscape,
  mobileInspectorOpen,
  mobileMultiSelectEnabled,
  snapEnabled,
  mobileObstacleNumbersEnabled,
  mobileRulersEnabled,
  mobileFlyModeActive,
  mobileToolsOpen,
  mobileViewOpen,
  saveStatusLabel,
  splitView,
  tab,
  canRedo,
  canUndo,
  onCloseInspector,
  onFitView,
  onDeleteSelection,
  onGroupSelection,
  onDuplicateSelection,
  onExitMobileMultiSelect,
  onFinishDrawing,
  onCancelDrawing,
  onRedo,
  onToggleSelectionLock,
  onOpenAppMenu,
  onOpenInspector,
  onOpenTools,
  onOpenView,
  onResumeSelectedPath,
  onSetMobileRulersEnabled,
  onSetMobileObstacleNumbersEnabled,
  onToggleSnapEnabled,
  onSelectPlacementElement,
  onSelectTool,
  onSetMobileToolsOpen,
  onSetMobileViewOpen,
  onStartFlyThrough,
  onStartMultiSelect,
  onUngroupSelection,
  onUndo,
  onTabChange,
}: EditorMobilePanelsProps) {
  const t = useTranslations("editor.mobilePanels.editorPanels");
  const dock = useTranslations("editor.mobileDock");
  const preview = useTranslations("editor.preview3dOverlay");
  const modes = useTranslations("editor.viewModeSwitch");
  const suggesting = useHiddenLine();

  // A drawer hides the rest of the page, so focus must not stay behind it.
  const openDrawer = (open: () => void) => () => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    open();
  };
  // Drawing and placing happen on the plan.
  const showPlan = () => {
    if (tab === "3d" && !splitView?.active) onTabChange("2d");
  };
  const drawLine = () => {
    showPlan();
    onSelectTool("polyline");
  };
  const resumeSelectedPathFromInspector = useCallback(
    (shapeId: string) => {
      onCloseInspector();
      onResumeSelectedPath(shapeId);
    },
    [onCloseInspector, onResumeSelectedPath]
  );

  const controls: DockControls = {
    tab,
    side: landscape,
    canUndo,
    undo: onUndo,
    toggleView: () => onTabChange(tab === "3d" ? "2d" : "3d"),
    openMenu: onOpenAppMenu,
    openCatalog: openDrawer(onOpenTools),
    openView: openDrawer(onOpenView),
    openInspector: openDrawer(onOpenInspector),
    startDrawing: drawLine,
    resumeDrawing: onResumeSelectedPath,
    finishDrawing: onFinishDrawing,
    cancelDrawing: onCancelDrawing,
    startMultiSelect: onStartMultiSelect,
    exitMultiSelect: onExitMobileMultiSelect,
    duplicate: onDuplicateSelection,
    remove: onDeleteSelection,
    group: onGroupSelection,
    ungroup: onUngroupSelection,
    toggleLock: onToggleSelectionLock,
  };

  return (
    <>
      {!mobileFlyModeActive && !suggesting && (
        <MobileDock
          controls={controls}
          multiSelect={mobileMultiSelectEnabled}
          inspectorOpen={mobileInspectorOpen}
          canRedo={canRedo}
          redo={onRedo}
          fitView={onFitView}
        />
      )}

      <MobileDrawer
        open={mobileInspectorOpen}
        onOpenChange={(open) => {
          if (!open) onCloseInspector();
        }}
        title={t("inspector.title")}
        contentClassName="h-[82dvh] max-h-[92dvh] min-h-[72dvh] overscroll-contain"
        bodyClassName="bg-card min-h-0 touch-pan-y overscroll-y-contain [-webkit-overflow-scrolling:touch] p-0"
        repositionInputs
      >
        <Inspector
          mobileInline
          onResumeSelectedPath={resumeSelectedPathFromInspector}
          onDrawLine={() => {
            onCloseInspector();
            drawLine();
          }}
        />
      </MobileDrawer>

      <MobileDrawer
        open={mobileToolsOpen}
        onOpenChange={onSetMobileToolsOpen}
        title={dock("addTitle")}
        contentClassName="h-[82dvh] max-h-[92dvh]"
        bodyClassName="pt-3 pb-4"
      >
        <MobileCatalog
          onSelectPlacementElement={(tool, id) => {
            showPlan();
            onSelectPlacementElement(tool, id);
          }}
        />
      </MobileDrawer>

      <Popover open={mobileViewOpen} onOpenChange={onSetMobileViewOpen}>
        <PopoverAnchor
          className={
            landscape
              ? "fixed right-[calc(4.5rem+env(safe-area-inset-right))] bottom-3"
              : "fixed right-3 bottom-[calc(3.75rem+env(safe-area-inset-bottom))]"
          }
        />
        <PopoverContent
          side={landscape ? "left" : "top"}
          align="end"
          sideOffset={12}
          collisionPadding={10}
          aria-label={t("view.title")}
          className="max-h-[var(--radix-popover-content-available-height)] w-64 overflow-y-auto rounded-xl p-2 motion-reduce:animate-none!"
        >
          {splitView && (
            <OverlayToggle
              drawer
              icon={splitView.layout === "rows" ? Rows2 : Columns2}
              label={modes("split")}
              pressed={splitView.active}
              disabled={!splitView.available && !splitView.active}
              onChange={(active) => {
                if (active) splitView.onSelect();
                else onTabChange(tab);
              }}
            />
          )}
          <ViewControls
            splitView={splitView}
            hasPath={hasPath}
            mobileObstacleNumbersEnabled={mobileObstacleNumbersEnabled}
            mobileRulersEnabled={mobileRulersEnabled}
            onFitView={onFitView}
            onSetMobileObstacleNumbersEnabled={
              onSetMobileObstacleNumbersEnabled
            }
            onSetMobileRulersEnabled={onSetMobileRulersEnabled}
            onStartFlyThrough={onStartFlyThrough}
            saveStatusLabel={saveStatusLabel}
            snapEnabled={snapEnabled}
            onToggleSnapEnabled={onToggleSnapEnabled}
            closePanel={() => onSetMobileViewOpen(false)}
            tab={tab}
          />
          <div className="border-border flex min-h-12 items-center gap-3 border-t pt-1 pl-2 text-sm font-medium">
            <Globe aria-hidden className="size-4 shrink-0" />
            <span className="flex-1">{preview("location")}</span>
            <EnvironmentPicker preview={tab === "3d" || !!splitView?.active} />
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
