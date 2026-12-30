import type { RegisteredRouter } from "@tanstack/react-router";

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  LayoutGrid,
  PencilLine,
  Redo2,
  Undo2,
  X,
  Scan,
  Share2,
  SlidersHorizontal,
  SquareMousePointer,
} from "lucide-react";
import { useTranslations } from "use-intl";
import {
  MobileRouteControls,
  type RouteScroll,
} from "@/components/inspector/views/polyline/mobile-route-controls";
import Inspector from "@/components/inspector/Inspector";
import { MobileQuickActionsOverlay } from "./MobileQuickActionsOverlay";
import { MultiSelectOverlay } from "@/components/editor/mobile/MultiSelectOverlay";
import { ToolsControls } from "@/components/editor/mobile/ToolsControls";
import { ViewControls } from "@/components/editor/mobile/ViewControls";
import { Button } from "@/components/ui/button";
import { MobileDrawer } from "@/components/MobileDrawer";
import type { EditorTool, Translate } from "@/lib/editor/tool-registry";
import { getEditorMobilePanelsViewModel } from "@/lib/editor/mobile/view-model";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import dock from "./MobileDock.module.css";
import { cn } from "@/lib/utils";

export type EditorViewportTab = "2d" | "3d";

interface EditorMobilePanelsProps {
  activeTool: EditorTool;
  activePlacementElementId: Partial<Record<EditorTool, TrackElementCatalogId>>;
  activePresetLabel?: string | null;
  lineIds?: string[];
  mobileLineId?: string | null;
  selectedLineId?: string;
  onChangeLine?: (id: string | null) => void;
  hasPath: boolean;
  mobileInspectorOpen: boolean;
  routeViewport?: { height: number; bottom: number };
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

export function EditorMobilePanels({
  activeTool,
  activePlacementElementId,
  activePresetLabel,
  canAddWaypoint = false,
  canDeleteWaypoint = false,
  canResumePathEditing = false,
  canRedo,
  canUngroupSelection,
  canUndo,
  lineIds = [],
  mobileLineId,
  selectedLineId,
  onChangeLine,
  hasPath,
  mobileInspectorOpen,
  routeViewport,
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
  const inspectingRoute = mobileInspectorOpen && !!routeViewport;
  const [pin, setPin] = useState<HTMLDivElement | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const saved = useRef<RouteScroll | null>(null);
  const tHistory = useTranslations("editor.header");
  const tLine = useTranslations("editor.mobileLine");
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
  const lineTarget =
    mobileLineId ??
    (selectedLineId && lineIds.includes(selectedLineId)
      ? selectedLineId
      : null);
  const showQuickAdjustOverlayVisible =
    showQuickAdjustOverlay &&
    singleSelectionCanQuickAdjust &&
    (!mobileLineId || canAddWaypoint);
  return (
    <>
      {/* Wider layouts already have history buttons in the header. */}
      {!readOnly &&
        !mobileFlyModeActive &&
        activeTool !== "polyline" &&
        (canUndo || canRedo) && (
          <div className="fixed top-[calc(3.75rem+env(safe-area-inset-top))] right-[calc(0.5rem+env(safe-area-inset-right))] z-30 flex flex-col rounded-full border border-white/10 bg-slate-950/86 p-0.5 text-white shadow-lg backdrop-blur group-has-[[data-waypoint-dock]_input:focus]/studio:hidden sm:hidden">
            <Button
              variant="ghost"
              size="icon"
              className="size-11 rounded-full hover:bg-white/10 hover:text-white active:scale-90 disabled:opacity-35"
              aria-label={tHistory("undo")}
              disabled={!canUndo}
              onClick={onUndo}
            >
              <Undo2 className="size-[18px]" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 rounded-full hover:bg-white/10 hover:text-white active:scale-90 disabled:opacity-35"
              aria-label={tHistory("redo")}
              disabled={!canRedo}
              onClick={onRedo}
            >
              <Redo2 className="size-[18px]" />
            </Button>
          </div>
        )}
      {!inspectingRoute && onChangeLine && lineTarget && (
        <Button
          className="fixed top-[calc(6.5rem+env(safe-area-inset-top))] left-1/2 z-30 min-h-11 -translate-x-1/2 rounded-full bg-slate-950/90 px-4 text-white shadow-lg hover:bg-slate-900"
          onClick={() => onChangeLine(mobileLineId ? null : lineTarget)}
        >
          {mobileLineId ? (
            <>
              {tLine("exit")}
              <X />
            </>
          ) : (
            <>
              <PencilLine />
              {tLine("edit")}
            </>
          )}
        </Button>
      )}
      {!inspectingRoute && !readOnly && !mobileFlyModeActive && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 group-has-[[data-waypoint-dock]]/studio:hidden lg:hidden"
          style={{
            bottom: isLandscapeMobile
              ? "calc(0.35rem + env(safe-area-inset-bottom))"
              : "calc(0.55rem + env(safe-area-inset-bottom))",
          }}
        >
          <div
            className={cn(
              dock.navigation,
              "pointer-events-auto flex w-full max-w-sm items-center gap-1 rounded-[1.35rem] border border-white/10 bg-slate-950/86 p-1.5 text-white shadow-[0_18px_36px_rgba(15,23,42,0.32)] backdrop-blur landscape:max-w-66 landscape:gap-0.5 landscape:px-1 landscape:py-1"
            )}
          >
            <button
              type="button"
              onClick={handleMobileSelectButton}
              className={cn(
                "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium transition-colors landscape:gap-0.5 landscape:px-1.5 landscape:py-1.5",
                activeTool === "select" && !mobileMultiSelectEnabled
                  ? "bg-white text-slate-950"
                  : "text-white/72 hover:bg-white/10 hover:text-white"
              )}
            >
              <SquareMousePointer className="size-3.5" />
              <span className="max-w-full truncate">
                {mobileMultiSelectEnabled ? t("nav.exit") : t("nav.select")}
              </span>
            </button>
            <button
              type="button"
              onClick={openToolsDrawer}
              className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white landscape:gap-0.5 landscape:px-1.5 landscape:py-1.5"
            >
              <LayoutGrid className="size-3.5" />
              <span className="max-w-full truncate">{t("nav.tools")}</span>
            </button>
            <div className="min-w-0 flex-[1.25]">
              <div className="mx-auto flex max-w-34 flex-col items-center justify-center rounded-[0.95rem] border border-white/10 bg-white/8 px-1.5 py-1 text-center">
                <p className="text-[8px] font-medium tracking-[0.08em] text-white/52 uppercase">
                  {mobileStatusTitle}
                </p>
                <p className="max-w-full truncate text-[11px] leading-tight font-semibold text-white">
                  {mobileStatusValue}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openInspectorDrawer}
              className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white landscape:gap-0.5 landscape:px-1.5 landscape:py-1.5"
            >
              <SlidersHorizontal className="size-3.5" />
              <span className="max-w-full truncate">{t("nav.inspect")}</span>
            </button>
            <button
              type="button"
              onClick={openViewDrawer}
              className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white landscape:gap-0.5 landscape:px-1.5 landscape:py-1.5"
            >
              <Scan className="size-3.5" />
              <span className="max-w-full truncate">{t("nav.view")}</span>
            </button>
          </div>
        </div>
      )}

      {readOnly && !mobileFlyModeActive && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 lg:hidden"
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

      {!inspectingRoute && showQuickAdjustOverlayVisible && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 lg:hidden"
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
          headerless={!!routeViewport}
          bodyRef={body}
          pinnedContent={
            routeViewport ? (
              <div ref={setPin} className="shrink-0" />
            ) : undefined
          }
          overlayClassName={
            routeViewport ? "bg-black/5 motion-reduce:animate-none" : undefined
          }
          contentStyle={
            routeViewport && {
              height: routeViewport.height,
              bottom: routeViewport.bottom,
            }
          }
          contentClassName={
            routeViewport
              ? "overflow-clip overscroll-contain motion-reduce:animate-none! motion-reduce:transition-none!"
              : "h-[82dvh] max-h-[92dvh] min-h-[72dvh] overscroll-contain"
          }
          bodyClassName={cn(
            "bg-card min-h-0 touch-pan-y overscroll-y-contain [-webkit-overflow-scrolling:touch] p-0",
            routeViewport && "[overflow-anchor:none]"
          )}
          repositionInputs={!routeViewport}
        >
          <MobileRouteControls.Provider
            value={routeViewport ? { pin, body, saved } : null}
          >
            <Inspector
              mobileInline
              onResumeSelectedPath={resumeSelectedPathFromInspector}
            />
          </MobileRouteControls.Provider>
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
            lineIds={lineIds}
            onEditLine={onChangeLine}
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
