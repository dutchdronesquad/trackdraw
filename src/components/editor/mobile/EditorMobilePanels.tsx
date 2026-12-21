import { useHandleReading } from "@/store/handle-reading";
import { formatHandleElevation } from "@/lib/track/units";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { useHiddenLine } from "../RouteSuggestion";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { CheckStrip } from "@/components/inspector/TrackCheckPanel";
import type { RegisteredRouter } from "@tanstack/react-router";

import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  LayoutGrid,
  Lock,
  PencilLine,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  Share2,
  SlidersHorizontal,
  SquareMousePointer,
  Trash2,
  Unlock,
} from "lucide-react";
import { useTranslations } from "use-intl";
import Inspector from "@/components/inspector/Inspector";
import { MultiSelectOverlay } from "@/components/editor/mobile/MultiSelectOverlay";
import { ToolsControls } from "@/components/editor/mobile/ToolsControls";
import type { SplitViewOption } from "../ViewModeSwitch";
import { ViewControls } from "@/components/editor/mobile/ViewControls";
import { MobileDrawer } from "@/components/MobileDrawer";
import type { EditorTool, Translate } from "@/lib/editor/tool-registry";
import { getEditorMobilePanelsViewModel } from "@/lib/editor/mobile/view-model";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { cn } from "@/lib/utils";

export type EditorViewportTab = "2d" | "3d";

interface EditorMobilePanelsProps {
  activeTool: EditorTool;
  activePlacementElementId: Partial<Record<EditorTool, TrackElementCatalogId>>;
  activePresetLabel?: string | null;
  hasPath: boolean;
  mobileInspectorOpen: boolean;
  mobileMultiSelectEnabled: boolean;
  snapEnabled: boolean;
  mobileObstacleNumbersEnabled: boolean;
  mobileRulersEnabled: boolean;
  mobileFlyModeActive: boolean;
  mobilePrecisionStep: number;
  mobilePrecisionStepLabel: string;
  mobileToolsOpen: boolean;
  mobileViewOpen: boolean;
  readOnly: boolean;
  readOnlyMenuOpen: boolean;
  singleSelectedShapeLabel: string | null;
  singleSelectionCanNudge: boolean;
  singleSelectionCanQuickAdjust: boolean;
  canAddWaypoint?: boolean;
  canDeleteWaypoint?: boolean;
  canResumePathEditing?: boolean;
  singleSelectionCanRotate: boolean;
  selectionLocked: boolean;
  selectionHasLockedShapes: boolean;
  selectedCount: number;
  selectedGroupName?: string | null;
  saveStatusLabel: string;
  splitView?: SplitViewOption;
  tab: EditorViewportTab;
  onCloseInspector: () => void;
  onFitView: () => void;
  onDeleteSelection: () => void;
  onAddWaypoint?: () => void;
  onGroupSelection: () => void;
  onDuplicateSelection: () => void;
  onDeleteWaypoint?: () => void;
  onExitMobileMultiSelect: () => void;
  onRedo: () => void;
  onToggleSelectionLock: () => void;
  onNudgeSelection: (dx: number, dy: number) => void;
  onOpenInspector: () => void;
  onOpenReadOnlyMenu: () => void;
  onOpenTools: () => void;
  onOpenView: () => void;
  onRotateSelection: (delta: number) => void;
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
  onSetReadOnlyMenuOpen: (open: boolean) => void;
  onShare: () => void;
  onSetGroupName?: (name: string) => void;

  onStartFlyThrough: () => void;
  studioHref?: string;
  onUngroupSelection: () => void;
  onUndo: () => void;
  onTabChange: (tab: EditorViewportTab) => void;
  canRedo: boolean;
  canUngroupSelection: boolean;
  canUndo: boolean;
}

function MobileQuickActionsOverlay({
  className,
  canResumePathEditing = false,
  mobilePrecisionStep,
  mobilePrecisionStepLabel,
  onDeleteSelection,
  onAddWaypoint,
  onResumeSelectedPath,
  onDuplicateSelection,
  onDeleteWaypoint,
  onNudgeSelection,
  onRotateSelection,
  onToggleSelectionLock,
  selectionLocked,
  selectionHasLockedShapes,
  singleSelectedShapeLabel,
  canAddWaypoint = false,
  canDeleteWaypoint = false,
  singleSelectionCanNudge,
  singleSelectionCanRotate,
}: {
  className: string;
  canResumePathEditing?: boolean;
  mobilePrecisionStep: number;
  mobilePrecisionStepLabel: string;
  onDeleteSelection: () => void;
  onAddWaypoint?: () => void;
  onResumeSelectedPath?: () => void;
  onDuplicateSelection: () => void;
  onDeleteWaypoint?: () => void;
  onNudgeSelection: (dx: number, dy: number) => void;
  onRotateSelection: (delta: number) => void;
  onToggleSelectionLock: () => void;
  selectionLocked: boolean;
  selectionHasLockedShapes: boolean;
  singleSelectedShapeLabel: string | null;
  canAddWaypoint?: boolean;
  canDeleteWaypoint?: boolean;
  singleSelectionCanNudge: boolean;
  singleSelectionCanRotate: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const t = useTranslations("editor.mobilePanels.editorPanels");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={className}
    >
      <div className="flex items-start justify-between gap-3 px-1 pb-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold tracking-[0.08em] text-white/92 uppercase">
            {expanded ? t("quickActions.adjustTitle") : t("quickActions.title")}
          </p>
          <p className="truncate text-[11px] text-white/70">
            {canAddWaypoint
              ? t("quickActions.hints.addPoint")
              : canDeleteWaypoint
                ? t("quickActions.hints.deleteWaypoint")
                : canResumePathEditing
                  ? t("quickActions.hints.resume")
                  : t("quickActions.hints.selectionStep", {
                      label:
                        singleSelectedShapeLabel ??
                        t("quickActions.hints.selectionFallback"),
                      step: mobilePrecisionStepLabel,
                    })}
          </p>
        </div>
      </div>

      {!expanded ? (
        <div className="grid grid-cols-4 gap-0.5">
          {canAddWaypoint ? (
            <button
              type="button"
              onClick={onAddWaypoint}
              disabled={selectionHasLockedShapes}
              className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
            >
              <Plus className="size-4" />
              <span className="max-w-full leading-tight wrap-anywhere">
                {t("quickActions.actions.addPoint")}
              </span>
            </button>
          ) : canResumePathEditing ? (
            <button
              type="button"
              onClick={() => onResumeSelectedPath?.()}
              disabled={selectionHasLockedShapes}
              className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
            >
              <PencilLine className="size-4" />
              <span className="max-w-full leading-tight wrap-anywhere">
                {t("quickActions.actions.editPath")}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onDuplicateSelection}
              disabled={selectionHasLockedShapes}
              className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
            >
              <Copy className="size-4" />
              <span className="max-w-full leading-tight wrap-anywhere">
                {t("quickActions.actions.duplicate")}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSelectionLock}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white"
          >
            {selectionLocked ? (
              <Unlock className="size-4" />
            ) : (
              <Lock className="size-4" />
            )}
            <span className="max-w-full leading-tight wrap-anywhere">
              {selectionLocked
                ? t("quickActions.actions.unlock")
                : t("quickActions.actions.lock")}
            </span>
          </button>
          <button
            type="button"
            onClick={canDeleteWaypoint ? onDeleteWaypoint : onDeleteSelection}
            disabled={selectionHasLockedShapes}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-400/12 hover:text-rose-200 disabled:text-white/35"
          >
            <Trash2 className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {canDeleteWaypoint
                ? t("quickActions.actions.deletePoint")
                : t("quickActions.actions.delete")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            disabled={selectionHasLockedShapes}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <SlidersHorizontal className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {t("quickActions.actions.adjust")}
            </span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-0.5">
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/62 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {t("quickActions.actions.back")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onRotateSelection(-15)}
            disabled={!singleSelectionCanRotate}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <RotateCcw className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">-15°</span>
          </button>
          <button
            type="button"
            onClick={() => onRotateSelection(15)}
            disabled={!singleSelectionCanRotate}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <RotateCw className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">+15°</span>
          </button>
          <div className="flex items-center justify-center text-[9px] font-medium tracking-[0.08em] text-white/35 uppercase">
            {t("quickActions.adjust.step")}
          </div>
          <button
            type="button"
            onClick={() => onNudgeSelection(-mobilePrecisionStep, 0)}
            disabled={!singleSelectionCanNudge}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <ArrowLeft className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {t("quickActions.adjust.left")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNudgeSelection(0, -mobilePrecisionStep)}
            disabled={!singleSelectionCanNudge}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <ArrowUp className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {t("quickActions.adjust.up")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNudgeSelection(0, mobilePrecisionStep)}
            disabled={!singleSelectionCanNudge}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <ArrowDown className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {t("quickActions.adjust.down")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNudgeSelection(mobilePrecisionStep, 0)}
            disabled={!singleSelectionCanNudge}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.95rem] px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white disabled:text-white/35"
          >
            <ArrowRight className="size-4" />
            <span className="max-w-full leading-tight wrap-anywhere">
              {t("quickActions.adjust.right")}
            </span>
          </button>
        </div>
      )}
    </motion.div>
  );
}

// Let translated labels set the minimum button width, even on a single foldable pane.
const navButton =
  "flex min-h-12 min-w-11 flex-[1_0_auto] flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white @max-[360px]/nav:min-h-11 @max-[360px]/nav:py-1 @max-[300px]/nav:text-[10px] landscape:gap-0.5 landscape:py-1.5";

export function EditorMobilePanels({
  splitView,
  activeTool,
  activePlacementElementId,
  activePresetLabel,
  canAddWaypoint = false,
  canDeleteWaypoint = false,
  canResumePathEditing = false,
  canRedo,
  canUngroupSelection,
  canUndo,
  hasPath,
  mobileInspectorOpen,
  mobileMultiSelectEnabled,
  snapEnabled,
  mobileObstacleNumbersEnabled,
  mobileRulersEnabled,
  mobileFlyModeActive,
  mobilePrecisionStep,
  mobilePrecisionStepLabel,
  mobileToolsOpen,
  mobileViewOpen,
  readOnly,
  readOnlyMenuOpen,
  singleSelectedShapeLabel,
  singleSelectionCanNudge,
  singleSelectionCanQuickAdjust,
  singleSelectionCanRotate,
  selectionLocked,
  selectionHasLockedShapes,
  selectedCount,
  selectedGroupName,
  saveStatusLabel,
  tab,
  onCloseInspector,
  onAddWaypoint,
  onDeleteSelection,
  onDeleteWaypoint,
  onGroupSelection,
  onDuplicateSelection,
  onExitMobileMultiSelect,
  onRedo,
  onToggleSelectionLock,
  onFitView,
  onNudgeSelection,
  onOpenInspector,
  onOpenReadOnlyMenu,
  onOpenTools,
  onOpenView,
  onRotateSelection,
  onResumeSelectedPath,
  onSetMobileRulersEnabled,
  onSetMobileObstacleNumbersEnabled,
  onToggleSnapEnabled,
  onSelectPlacementElement,
  onSelectTool,
  onSetMobileToolsOpen,
  onSetMobileViewOpen,
  onSetReadOnlyMenuOpen,
  onShare,
  onSetGroupName,
  onStartFlyThrough,
  onUngroupSelection,
  onUndo,
  onTabChange,
  studioHref = "/studio",
}: EditorMobilePanelsProps) {
  const t = useTranslations("editor.mobilePanels.editorPanels");
  const tStatusBar = useTranslations("editor.statusBar");
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const mobileOverlaySurfaceClassName =
    "pointer-events-auto w-full max-w-sm rounded-[1.35rem] border border-white/10 bg-slate-950/86 p-2 text-white shadow-[0_18px_36px_rgba(15,23,42,0.32)] backdrop-blur";
  const [isLandscapeMobile, setIsLandscapeMobile] = useState(false);

  const blurActiveControl = () => {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) {
      activeElement.blur();
    }
  };

  const openInspectorDrawer = () => {
    blurActiveControl();
    onOpenInspector();
  };

  const openToolsDrawer = () => {
    blurActiveControl();
    onOpenTools();
  };

  const openReadOnlyDrawer = () => {
    blurActiveControl();
    onOpenReadOnlyMenu();
  };

  const openViewDrawer = () => {
    blurActiveControl();
    onOpenView();
  };

  const resumeSelectedPathFromInspector = useCallback(
    (shapeId: string) => {
      onCloseInspector();
      onResumeSelectedPath(shapeId);
    },
    [onCloseInspector, onResumeSelectedPath]
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(max-width: 1023px) and (orientation: landscape)"
    );
    const updateLandscapeMobile = () =>
      setIsLandscapeMobile(mediaQuery.matches);
    updateLandscapeMobile();
    mediaQuery.addEventListener("change", updateLandscapeMobile);
    return () =>
      mediaQuery.removeEventListener("change", updateLandscapeMobile);
  }, []);

  const { mobileStatusTitle, mobileStatusValue, showQuickAdjustOverlay } =
    getEditorMobilePanelsViewModel({
      activePresetLabel,
      activeTool,
      mobileMultiSelectEnabled,
      readOnly,
      selectedCount,
      t: tShapes,
      tab,
    });
  const inspectorHint =
    selectedCount > 0
      ? tStatusBar("selected", { count: selectedCount })
      : t("inspector.designSettingsHint");
  const handleMobileSelectButton = () => {
    if (mobileMultiSelectEnabled) {
      onExitMobileMultiSelect();
      return;
    }
    onSelectTool("select");
  };
  const check = useTrackCheck();
  const count = check?.report?.issues.length ?? 0;
  const suggesting = useHiddenLine();
  const showQuickAdjustOverlayVisible =
    !suggesting &&
    !check?.current &&
    showQuickAdjustOverlay &&
    singleSelectionCanQuickAdjust;
  return (
    <>
      {!readOnly && !mobileFlyModeActive && (
        <div
          className="@container/nav pointer-events-none fixed inset-x-0 z-30 flex justify-center px-1.5 lg:hidden"
          data-plan-tools=""
          style={{
            bottom: isLandscapeMobile
              ? "calc(0.35rem + env(safe-area-inset-bottom))"
              : "calc(0.55rem + env(safe-area-inset-bottom))",
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-0.5 rounded-[1.35rem] border border-white/10 bg-slate-950/86 p-1.5 text-white shadow-[0_18px_36px_rgba(15,23,42,0.32)] backdrop-blur @max-[360px]/nav:grid @max-[360px]/nav:grid-cols-[repeat(4,minmax(max-content,1fr))] @max-[360px]/nav:p-1 @min-[300px]/nav:mx-1.5 @min-[360px]/nav:mx-0 @min-[378px]/nav:mx-1.5 landscape:py-1"
          >
            <button
              type="button"
              onClick={handleMobileSelectButton}
              className={cn(
                navButton,
                activeTool === "select" &&
                  !mobileMultiSelectEnabled &&
                  "bg-white text-slate-950 hover:bg-white hover:text-slate-950"
              )}
            >
              <SquareMousePointer className="size-3.5" />
              <span className="whitespace-nowrap">
                {mobileMultiSelectEnabled ? t("nav.exit") : t("nav.select")}
              </span>
            </button>
            <button
              type="button"
              onClick={openToolsDrawer}
              className={navButton}
            >
              <LayoutGrid className="size-3.5" />
              <span className="whitespace-nowrap">{t("nav.tools")}</span>
            </button>
            <MobileStatus
              title={mobileStatusTitle}
              value={mobileStatusValue}
              hideWhenNarrow={
                activeTool === "select" &&
                !mobileMultiSelectEnabled &&
                selectedCount <= 1
              }
            />
            <button
              type="button"
              onClick={openInspectorDrawer}
              className={navButton}
            >
              <span className="relative">
                <SlidersHorizontal className="size-3.5" />
                {count > 0 && (
                  <span className="absolute -top-1 left-3 rounded-full bg-amber-400 px-1 text-[10px] leading-4 text-slate-950">
                    {count}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{t("nav.inspect")}</span>
            </button>
            <button
              type="button"
              onClick={openViewDrawer}
              className={navButton}
            >
              <Scan className="size-3.5" />
              <span className="whitespace-nowrap">{t("nav.view")}</span>
            </button>
          </motion.div>
        </div>
      )}

      {readOnly && !mobileFlyModeActive && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 lg:hidden"
          data-plan-tools=""
          style={{
            bottom: isLandscapeMobile
              ? "calc(0.35rem + env(safe-area-inset-bottom))"
              : "calc(0.55rem + env(safe-area-inset-bottom))",
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-1 rounded-[1.35rem] border border-white/10 bg-slate-950/86 p-1.5 text-white shadow-[0_18px_36px_rgba(15,23,42,0.32)] backdrop-blur"
          >
            <button
              type="button"
              onClick={openReadOnlyDrawer}
              className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Scan className="size-3.5" />
              <span className="max-w-full truncate">{t("nav.review")}</span>
            </button>
            <button
              type="button"
              onClick={onShare}
              className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Share2 className="size-3.5" />
              <span className="max-w-full truncate">{t("nav.share")}</span>
            </button>
            <Link<RegisteredRouter, string, string>
              href={studioHref}
              preload={false}
              className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white"
            >
              <ArrowRight className="size-3.5" />
              <span className="max-w-full truncate">{t("nav.editCopy")}</span>
            </Link>
          </motion.div>
        </div>
      )}

      {!suggesting &&
        check?.current &&
        !mobileInspectorOpen &&
        !mobileFlyModeActive && (
          <div
            data-plan-tools=""
            className="bg-card fixed inset-x-3 bottom-[calc(5.15rem+env(safe-area-inset-bottom))] z-30 rounded-xl shadow-lg lg:hidden"
          >
            <CheckStrip mobile />
          </div>
        )}
      {showQuickAdjustOverlayVisible && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 lg:hidden"
          data-plan-tools=""
          style={{
            bottom: isLandscapeMobile
              ? "calc(4.7rem + env(safe-area-inset-bottom))"
              : "calc(5.15rem + env(safe-area-inset-bottom))",
          }}
        >
          <MobileQuickActionsOverlay
            className={mobileOverlaySurfaceClassName}
            canResumePathEditing={canResumePathEditing}
            mobilePrecisionStep={mobilePrecisionStep}
            mobilePrecisionStepLabel={mobilePrecisionStepLabel}
            canAddWaypoint={canAddWaypoint}
            canDeleteWaypoint={canDeleteWaypoint}
            onAddWaypoint={onAddWaypoint}
            onResumeSelectedPath={onResumeSelectedPath}
            onDeleteSelection={onDeleteSelection}
            onDeleteWaypoint={onDeleteWaypoint}
            onDuplicateSelection={onDuplicateSelection}
            onNudgeSelection={onNudgeSelection}
            onRotateSelection={onRotateSelection}
            onToggleSelectionLock={onToggleSelectionLock}
            selectionLocked={selectionLocked}
            selectionHasLockedShapes={selectionHasLockedShapes}
            singleSelectedShapeLabel={singleSelectedShapeLabel}
            singleSelectionCanNudge={singleSelectionCanNudge}
            singleSelectionCanRotate={singleSelectionCanRotate}
          />
        </div>
      )}

      {!readOnly && tab === "2d" && mobileMultiSelectEnabled && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 lg:hidden"
          data-plan-tools=""
          style={{
            bottom: isLandscapeMobile
              ? "calc(4.7rem + env(safe-area-inset-bottom))"
              : "calc(5.15rem + env(safe-area-inset-bottom))",
          }}
        >
          <MultiSelectOverlay
            canUngroupSelection={canUngroupSelection}
            className={mobileOverlaySurfaceClassName}
            onDeleteSelection={onDeleteSelection}
            onDuplicateSelection={onDuplicateSelection}
            onGroupSelection={onGroupSelection}
            onSetGroupName={onSetGroupName}
            onToggleSelectionLock={onToggleSelectionLock}
            onUngroupSelection={onUngroupSelection}
            selectedCount={selectedCount}
            selectedGroupName={selectedGroupName}
            hasLockedSelection={selectionHasLockedShapes}
            selectionLocked={selectionLocked}
          />
        </div>
      )}

      {!readOnly && (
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
              if (tab === "3d") onTabChange("2d");
              onSelectTool("polyline");
            }}
          />
        </MobileDrawer>
      )}

      {!readOnly && (
        <MobileDrawer
          open={mobileToolsOpen}
          onOpenChange={onSetMobileToolsOpen}
          title={t("tools.title")}
          subtitle={
            tab === "3d"
              ? t("tools.subtitles.preview3d")
              : t("tools.subtitles.canvas2d")
          }
          bodyClassName="space-y-4 pt-3 pb-4"
        >
          <ToolsControls
            activeTool={activeTool}
            activePlacementElementId={activePlacementElementId}
            canRedo={canRedo}
            canUndo={canUndo}
            tab={tab}
            onRedo={onRedo}
            onSelectPlacementElement={onSelectPlacementElement}
            onSelectTool={onSelectTool}
            onUndo={onUndo}
          />
        </MobileDrawer>
      )}

      {!readOnly && (
        <MobileDrawer
          open={mobileViewOpen}
          onOpenChange={onSetMobileViewOpen}
          title={t("view.title")}
          subtitle={t("view.subtitle")}
          bodyClassName="space-y-5 pt-3 pb-4"
        >
          <ViewControls
            splitView={splitView}
            hasPath={hasPath}
            inspectorHint={inspectorHint}
            mobileObstacleNumbersEnabled={mobileObstacleNumbersEnabled}
            mobileRulersEnabled={mobileRulersEnabled}
            onFitView={onFitView}
            onSetMobileObstacleNumbersEnabled={
              onSetMobileObstacleNumbersEnabled
            }
            onSetMobileRulersEnabled={onSetMobileRulersEnabled}
            onStartFlyThrough={onStartFlyThrough}
            onTabChange={onTabChange}
            saveStatusLabel={saveStatusLabel}
            snapEnabled={snapEnabled}
            onToggleSnapEnabled={onToggleSnapEnabled}
            closePanel={() => onSetMobileViewOpen(false)}
            tab={tab}
          />
        </MobileDrawer>
      )}

      {readOnly && (
        <MobileDrawer
          open={readOnlyMenuOpen}
          onOpenChange={onSetReadOnlyMenuOpen}
          title={t("view.title")}
          subtitle={t("view.subtitle")}
          bodyClassName="space-y-5 pt-3 pb-4"
        >
          <ViewControls
            splitView={splitView}
            hasPath={hasPath}
            inspectorHint=""
            mobileObstacleNumbersEnabled={mobileObstacleNumbersEnabled}
            mobileRulersEnabled={mobileRulersEnabled}
            onFitView={onFitView}
            onSetMobileObstacleNumbersEnabled={
              onSetMobileObstacleNumbersEnabled
            }
            onSetMobileRulersEnabled={onSetMobileRulersEnabled}
            onShare={onShare}
            onStartFlyThrough={onStartFlyThrough}
            onTabChange={onTabChange}
            saveStatusLabel={saveStatusLabel}
            studioHref={studioHref}
            closePanel={() => onSetReadOnlyMenuOpen(false)}
            readOnly
            tab={tab}
          />
        </MobileDrawer>
      )}
    </>
  );
}

function MobileStatus({
  title,
  value,
  hideWhenNarrow,
}: {
  title: string;
  value: string;
  hideWhenNarrow: boolean;
}) {
  const reading = useHandleReading();
  const { unitSystem } = useMeasurementUnitSystem();
  const t = useTranslations("inspector");
  if (reading) {
    title =
      reading.kind === "rotation"
        ? t("transform.rotationLabel")
        : reading.kind === "tilt"
          ? t("dimensions.tiltLabel")
          : t("dimensions.elevationLabel", {
              unit: unitSystem === "metric" ? "m" : "ft",
            });
    value =
      reading.kind === "elevation"
        ? formatHandleElevation(reading.value, unitSystem)
        : reading.value + "°";
  }
  return (
    <div
      className={cn(
        "min-w-0 flex-[1_1_5rem] @max-[360px]/nav:order-first @max-[360px]/nav:col-span-full",
        hideWhenNarrow && !reading && "@max-[360px]/nav:hidden"
      )}
    >
      <div className="mx-auto flex max-w-34 flex-col items-center justify-center rounded-[0.95rem] border border-white/10 bg-white/8 px-1 py-1 text-center @max-[360px]/nav:max-w-full @max-[360px]/nav:flex-row @max-[360px]/nav:gap-1.5 @max-[360px]/nav:border-0 @max-[360px]/nav:bg-transparent @max-[360px]/nav:py-0">
        <p className="text-[8px] font-medium tracking-[0.08em] text-white/52 uppercase">
          {title}
        </p>
        <p className="line-clamp-2 max-w-full text-[11px] leading-tight font-semibold wrap-anywhere text-white @max-[360px]/nav:line-clamp-1">
          {value}
        </p>
      </div>
    </div>
  );
}
