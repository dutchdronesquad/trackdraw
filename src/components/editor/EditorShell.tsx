import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { motion, useReducedMotion } from "framer-motion";
import { useCurrentPath, useUrlSearchParams } from "@/hooks/use-url-location";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { useAccountProjectSync } from "./useAccountProjectSync";
import { useStudioDialog } from "./StudioDialogsProvider";
import { useEditorDialogs } from "./useEditorDialogs";
import { useManualProjectSave } from "./useManualProjectSave";
import { useStarterExperience } from "./useStarterExperience";
import { EditorWorkspace } from "./EditorWorkspace";
import { EditorStarterOverlay } from "./EditorStarterOverlay";
import { EditorDialogsHost } from "./EditorDialogsHost";
import type { TrackCanvasHandle } from "@/components/canvas/editor/TrackCanvas";
import type { TrackPreview3DHandle } from "@/components/canvas/editor/TrackPreview3D";
import { getEditorShellSelectionState } from "@/lib/editor/shell-view-model";
import { toolCatalogEntryIds } from "@/lib/editor/tool-registry";
import { CatalogDialog } from "./CatalogDialog";
import { usePlacementHistory } from "@/store/placement-history";
import { createDefaultDesign, serializeDesign } from "@/lib/track/design";
import { type EditorTool, type Translate } from "@/lib/editor/tool-registry";
import { loadProject } from "@/lib/projects";
import { downloadJsonFile } from "@/lib/export/download-json";
import { findPresetById } from "@/lib/planning/layout-presets";
import { useUserPresets } from "@/store/user-presets";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { useIsMobileLandscape, useIsMobileLayout } from "@/hooks/use-mobile";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  useDeveloperMode,
  useDeveloperModeShortcut,
} from "@/hooks/account/useDeveloperMode";
import { useUndoRedo } from "@/hooks/editor/useUndoRedo";
import { useEditorSplitView } from "@/hooks/editor/useEditorSplitView";
import { useSyncedEditorView } from "@/hooks/editor/useSyncedEditorView";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import { useOpenCloudProjectLink } from "./useOpenCloudProjectLink";
import { useEditorProjects } from "@/hooks/editor/useEditorProjects";
import { useCompleteProfile } from "@/hooks/account/useCompleteProfile";
import { usePersistentBoolean } from "@/hooks/usePersistentBoolean";
import { RotateCcw, Smartphone } from "lucide-react";
import type { EditorView } from "@/lib/editor/view";
import {
  useSessionActions,
  useTrackActions,
  useUiActions,
} from "@/store/actions";
import { useEditor } from "@/store/editor";
import {
  selectDesignShapes,
  selectHasPath,
  selectSelectionLocked,
  selectShapeRecordMap,
} from "@/store/selectors";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";
import {
  hasLockedSelection,
  showLockedSelectionActionBlockedToast,
} from "@/components/canvas/editor/useTrackCanvasShortcuts";
import { trackProductEvent } from "@/lib/product-events";
import { trackLocalizationDemand } from "@/lib/localization-demand";
import type { SupportedLocale } from "@/lib/i18n/locales";

const Header = browserLazy(
  createClientOnlyFn(() => import("./Header")),
  {}
);
const SharedHeader = browserLazy(
  createClientOnlyFn(() => import("./viewer/Header")),
  {}
);
const FeedbackDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/FeedbackDialog")),
  {}
);
const Toolbar = browserLazy(
  createClientOnlyFn(() => import("./Toolbar")),
  {}
);
const PerformanceHud = browserLazy(
  createClientOnlyFn(() => import("./PerformanceHud")),
  {}
);
const CommandPalette = browserLazy(
  createClientOnlyFn(() => import("./CommandPalette")),
  {}
);

const EditorMobilePanels = browserLazy<
  Parameters<typeof import("@/components/editor/mobile/Panels").Panels>[0]
>(
  createClientOnlyFn(() =>
    import("@/components/editor/mobile/Panels").then((mod) => ({
      default: mod.Panels,
    }))
  ),
  {}
);

const SharedMobilePanels = browserLazy(
  createClientOnlyFn(() => import("@/components/editor/viewer/MobilePanels")),
  {}
);

const SIDEBAR_COLLAPSED_STORAGE_KEY = "trackdraw.sidebarCollapsed";

function createFirstUseBlankDesign() {
  const design = createDefaultDesign();
  return {
    ...design,
    title: "",
    description: "",
  };
}

export default function EditorShell({
  readOnly = false,
  seedToken,
  initialTab = "2d",
  studioHref,
  existingShareMode = false,
  managedProject,
}: {
  readOnly?: boolean;
  seedToken?: string;
  initialTab?: EditorView;
  studioHref?: string;
  existingShareMode?: boolean;
  managedProject?: {
    onSave: () => void;
    statusLabel: string;
    saveLabel: string;
  };
}) {
  usePerfMetric("render:EditorShell");
  useDeveloperModeShortcut();

  const t = useTranslations("editor");
  const locale = useLocale() as SupportedLocale;
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const { undo, redo, canUndo, canRedo } = useUndoRedo();
  const { enabled: developerModeEnabled } = useDeveloperMode();
  const { unitSystem } = useMeasurementUnitSystem();
  const selection = useEditor((state) => state.session.selection);
  const design = useEditor((state) => state.track.design);
  const activeTool = useEditor((state) => state.ui.activeTool);
  const activePresetId = useEditor((state) => state.ui.activePresetId);
  const activePlacementElementId = useEditor(
    (state) => state.ui.activePlacementElementId
  );
  const snapEnabled = useEditor((state) => state.ui.snapEnabled);
  const {
    duplicateShapes,
    groupSelection,
    insertPolylinePoint,
    nudgeShapes,
    removeShapes,
    removePolylinePoint,
    replaceDesign,
    rotateShapes,
    setGroupName,
    setShapesLocked,
    ungroupSelection,
  } = useTrackActions();
  const {
    setActiveTool,
    setActivePlacementElementId,
    setActivePresetId,
    setSegmentSelection,
    toggleSnapEnabled,
    setVertexSelection,
  } = useUiActions();
  const { setSelection } = useSessionActions();
  const historyPaused = useEditor((state) => state.session.historyPaused);
  const interactionSessionDepth = useEditor(
    (state) => state.session.interactionSessionDepth
  );
  const designShapes = useEditor(selectDesignShapes);
  const hasPath = useEditor(selectHasPath);
  const shapeById = useEditor(selectShapeRecordMap);
  const selectionLocked = useEditor(selectSelectionLocked);
  const segmentSelection = useEditor((state) => state.ui.segmentSelection);
  const vertexSelection = useEditor((state) => state.ui.vertexSelection);
  const userPresets = useUserPresets((state) => state.userPresets);
  const activePreset = findPresetById(activePresetId, userPresets);
  const {
    activePresetLabel,
    canAddSelectedPolylineWaypoint,
    canDeleteSelectedPolylineWaypoint,
    canUngroupSelection,
    mobilePrecisionStep,
    mobilePrecisionStepLabel,
    selectedGroupName,
    selectedPolylineSegment,
    selectedPolylineVertex,
    singleSelectedShape,
    singleSelectedShapeLabel,
    singleSelectionCanRotate,
  } = getEditorShellSelectionState({
    activePresetName: activePreset?.name ?? null,
    designGridStep: design.field.gridStep,
    segmentSelection,
    selection,
    shapeById,
    t: tShapes,
    unitSystem,
    vertexSelection,
  });
  const isMobile = useIsMobileLayout();
  const isMobileLandscape = useIsMobileLandscape();
  const prefersReducedMotion = useReducedMotion();
  const { data: authSession } = authClient.useSession();
  const authUser = authSession?.user ?? null;
  const navigate = useNavigate();
  const pathname = useCurrentPath();
  const searchParams = useUrlSearchParams();
  const canvasRef = useRef<TrackCanvasHandle>(null);
  const preview3DRef = useRef<TrackPreview3DHandle>(null);
  const [tab, setTab] = useSyncedEditorView(initialTab);
  const [canvasAreaRef, split] = useEditorSplitView(!readOnly && !isMobile);
  const { setRequested: setSplitRequested } = split;
  const [hasVisited3D, setHasVisited3D] = useState(initialTab === "3d");
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [snapActive, setSnapActive] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [mobileViewOpen, setMobileViewOpen] = useState(false);
  const [readOnlyMenuOpen, setReadOnlyMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useStudioDialog("feedback");
  const [mobileRulersEnabled, setMobileRulersEnabled] = useState(false);
  const [mobileGizmoEnabled, setMobileGizmoEnabled] = useState(!readOnly);
  const [showObstacleNumbers, setShowObstacleNumbers] = useState(readOnly);
  const [mobileMultiSelectEnabled, setMobileMultiSelectEnabled] =
    useState(false);
  const [mobileDraftPathState, setMobileDraftPathState] = useState({
    active: false,
    canClose: false,
    closed: false,
    length: 0,
    pointCount: 0,
  });
  const [mobilePathBuilderPinnedOpen, setMobilePathBuilderPinnedOpen] =
    useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = usePersistentBoolean(
    SIDEBAR_COLLAPSED_STORAGE_KEY
  );
  const [pendingFlyThroughStart, setPendingFlyThroughStart] = useState(false);
  const [mobileFlyModeActive, setMobileFlyModeActive] = useState(false);

  useEffect(() => {
    if (readOnly) return;
    trackProductEvent(
      "editor.session_started",
      { projectId: design.id },
      { oncePerSession: `editor-session:${design.id}` }
    );
    trackLocalizationDemand(locale);
    if (initialTab === "3d") {
      trackProductEvent(
        "editor.3d_opened",
        { projectId: design.id },
        { oncePerSession: `editor-3d:${design.id}` }
      );
    }
  }, [design.id, initialTab, locale, readOnly]);

  const {
    shareOpen,
    setShareOpen,
    exportOpen,
    setExportOpen,
    importOpen,
    setImportOpen,
    shortcutsOpen,
    setShortcutsOpen,
    newProjectOpen,
    setNewProjectOpen,
    projectManagerOpen,
    setProjectManagerOpen,
    presetPickerOpen,
    setPresetPickerOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    openNewProjectDialog,
  } = useEditorDialogs({
    isMobile,
    setMobileToolsOpen,
  });

  const handleSeedTokenImported = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("token");
    const nextQuery = params.toString();
    const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    navigate({ href: nextUrl, replace: true, resetScroll: false });
  }, [pathname, navigate, searchParams]);

  const openAccountSettings = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("account", "profile");
    navigate({
      href: `${pathname}?${params.toString()}`,
      replace: true,
      resetScroll: false,
    });
  }, [pathname, navigate, searchParams]);

  const {
    projects,
    setProjects,
    restorePoints,
    setRestorePoints,
    activeRestorePointId,
    setActiveRestorePointId,
    saveStatusLabel,
    lastSnapshotLabel,
    setSaveStatusLabel,
    initialized,
    handleSaveSnapshot,
    handleOpenProject,
    handleDeleteProject,
    handleDeleteProjects,
    handleRenameProject,
    handleDuplicateProject,
    handleRestorePoint,
    handleDeleteRestorePoint,
    snapshotCurrentDesign,
  } = useEditorProjects({
    readOnly: readOnly || Boolean(managedProject),
    seedToken,
    design,
    historyPaused,
    interactionSessionDepth,
    replaceDesign,
    onSeedTokenImported: handleSeedTokenImported,
  });

  const {
    accountProjects,
    accountProjectsLoading,
    accountProjectsError,
    cloudProjectsAvailable,
    accountShares,
    accountSharesLoading,
    syncingProjectId,
    projectSyncMetaById,
    headerStatus,
    isAccountProject,
    syncDesignToAccount,
    handleRevokeShare,
    markProjectSyncFailed,
    handleSyncProject,
    handleOpenAccountProject,
    handleDuplicateAccountProject,
    handleArchiveAccountProject,
    projectVersionConflict,
    handleKeepLocalConflictCopy,
    handleOpenCloudConflictVersion,
    refreshAccountShares,
  } = useAccountProjectSync({
    authUserId: authUser?.id ?? null,
    readOnly: readOnly || Boolean(managedProject),
    design,
    projectManagerOpen,
    historyPaused,
    interactionSessionDepth,
    projects,
    initialized,
    snapshotCurrentDesign,
    replaceDesign,
    setProjects,
    setRestorePoints,
    setActiveRestorePointId,
    setSaveStatusLabel,
  });

  const handleCloudLinkOpened = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("project");
    navigate({
      href: params.size ? `${pathname}?${params}` : pathname,
      replace: true,
      resetScroll: false,
    });
  }, [pathname, navigate, searchParams]);
  useOpenCloudProjectLink({
    projectId:
      readOnly || managedProject || seedToken
        ? null
        : searchParams.get("project"),
    userId: authUser?.id ?? null,
    ready: initialized && cloudProjectsAvailable && !accountProjectsLoading,
    open: handleOpenAccountProject,
    onOpened: handleCloudLinkOpened,
  });

  const currentProjectSyncMeta = projectSyncMetaById[design.id];
  const { handleManualSave } = useManualProjectSave({
    readOnly: readOnly || Boolean(managedProject),
    design,
    isAccountProject,
    currentProjectSyncMeta,
    handleSaveSnapshot,
    syncDesignToAccount,
    markProjectSyncFailed,
    setSaveStatusLabel,
  });

  const {
    completeProfileOpen,
    handleCompleteProfileOpenChange,
    handleCompleteProfileSave,
  } = useCompleteProfile({
    readOnly: readOnly || Boolean(managedProject),
    authUser,
  });

  const handleOpenAccountProjectFromDialog = useCallback(
    async (projectId: string) => {
      const opened = await handleOpenAccountProject(projectId);
      if (opened) {
        setProjectManagerOpen(false);
      }
    },
    [handleOpenAccountProject, setProjectManagerOpen]
  );

  const handleTabChange = useCallback(
    (nextTab: EditorView, options?: { closeExport?: boolean }) => {
      setSplitRequested(false);
      if (nextTab === "3d" && tab !== "3d") {
        trackProductEvent(
          "editor.3d_opened",
          { projectId: design.id },
          { oncePerSession: `editor-3d:${design.id}` }
        );
      }
      if (tab === "3d" || nextTab === "3d") {
        setHasVisited3D(true);
      }
      setTab(nextTab);
      const params = new URLSearchParams(searchParams.toString());
      params.set("view", nextTab);
      if (options?.closeExport && params.get("dialog") === "export")
        params.delete("dialog");
      const nextQuery = params.toString();
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      navigate({ href: nextUrl, replace: true, resetScroll: false });
    },
    [
      design.id,
      pathname,
      navigate,
      searchParams,
      setSplitRequested,
      setTab,
      tab,
    ]
  );

  const openSplitView = () => {
    if (tab === "3d") {
      preview3DRef.current?.stopFlyThrough();
      handleTabChange("2d");
    } else {
      trackProductEvent(
        "editor.3d_opened",
        { projectId: design.id },
        { oncePerSession: `editor-3d:${design.id}` }
      );
    }
    setHasVisited3D(true);
    split.open();
  };

  const setActiveEditorTool = useCallback(
    (tool: string) => {
      setActiveTool(tool as EditorTool);
    },
    [setActiveTool]
  );

  const {
    setStarterDismissed,
    starterMode,
    shouldShowStarter: starterShouldShow,
    gateHintDismissed,
    desktopPathHintDismissed,
    desktopPreviewHintDismissed,
    review3DHintDismissed,
    postPathNudgeDismissed,
    showPostPathNudge,
    dismissGateHint,
    dismissDesktopPathHint,
    dismissDesktopPreviewHint,
    dismissReview3DHint,
    dismissPostPathNudge,
    applyStarterDesign,
    applyStarterLayout,
  } = useStarterExperience({
    readOnly: readOnly || Boolean(managedProject),
    authUserId: authUser?.id ?? null,
    cloudProjectsAvailable,
    design,
    designShapeCount: designShapes.length,
    hasPath,
    syncDesignToAccount,
    markProjectSyncFailed,
    setSaveStatusLabel,
    replaceDesign,
    handleTabChange: (nextTab) => handleTabChange(nextTab),
    resetSelectionState: () => {
      setSelection([]);
      setMobileMultiSelectEnabled(false);
      setMobilePathBuilderPinnedOpen(false);
    },
    setActiveTool: setActiveEditorTool,
    fitCanvas: () => canvasRef.current?.fitToWindow(),
    closeProjectAndToolSurfaces: () => {
      setProjectManagerOpen(false);
      setMobileToolsOpen(false);
    },
    createBlankDesign: createFirstUseBlankDesign,
  });

  const shouldShowStarter = !managedProject && initialized && starterShouldShow;

  // Keep the mobile inspector closed until explicitly opened from the mobile UI.
  useEffect(() => {
    if (selection.length === 0) {
      // oxlint-disable-next-line react/set-state-in-effect -- close mobile UI after deselection
      setMobileInspectorOpen(false);
      setMobileMultiSelectEnabled(false);
    }
  }, [selection]);

  useEffect(() => {
    if (activeTool === "polyline" || mobileDraftPathState.active) return;
    // oxlint-disable-next-line react/set-state-in-effect -- close the path builder after tool changes
    setMobilePathBuilderPinnedOpen(false);
  }, [activeTool, mobileDraftPathState.active]);

  useEffect(() => {
    const id =
      activePlacementElementId[activeTool] ?? toolCatalogEntryIds[activeTool];
    if (!readOnly && id) usePlacementHistory.getState().remember(id);
  }, [activeTool, activePlacementElementId, readOnly]);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const catalogReturnFocusRef = useRef<HTMLElement | null>(null);
  const openCatalog = useCallback(() => {
    // The persistent mobile Tools trigger survives its drawer being closed.
    catalogReturnFocusRef.current = document.activeElement?.closest(
      '[data-slot="mobile-drawer-content"]'
    )
      ? document.querySelector<HTMLElement>("[data-catalog-mobile-return]")
      : document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setMobileToolsOpen(false);
    setCatalogOpen(true);
  }, [setMobileToolsOpen]);

  const handlePlacementElementSelect = useCallback(
    (tool: EditorTool, entryId: TrackElementCatalogId) => {
      setSelection([]);
      setMobileMultiSelectEnabled(false);
      setMobilePathBuilderPinnedOpen(false);
      usePlacementHistory.getState().remember(entryId);
      setActivePlacementElementId(tool, entryId);
      setActiveTool(tool);
      setMobileToolsOpen(false);
    },
    [
      setActivePlacementElementId,
      setActiveTool,
      setMobileMultiSelectEnabled,
      setMobilePathBuilderPinnedOpen,
      setMobileToolsOpen,
      setSelection,
    ]
  );

  useEffect(() => {
    if (!pendingFlyThroughStart || tab !== "3d") return;

    let frameId = 0;

    const tryStart = () => {
      if (preview3DRef.current) {
        preview3DRef.current.startFlyThrough();
        setPendingFlyThroughStart(false);
        return;
      }
      frameId = window.requestAnimationFrame(tryStart);
    };

    frameId = window.requestAnimationFrame(tryStart);
    return () => window.cancelAnimationFrame(frameId);
  }, [pendingFlyThroughStart, tab]);

  const handleMobileMultiSelectStart = useCallback(
    (shapeId: string) => {
      setMobileMultiSelectEnabled(true);
      setActiveTool("select");
      setSelection(
        selection.includes(shapeId) ? selection : [...selection, shapeId]
      );
    },
    [selection, setActiveTool, setSelection]
  );

  const handleResumeSelectedPath = useCallback(
    (shapeId: string) => {
      const shape = shapeById[shapeId];
      if (!shape || shape.kind !== "polyline" || shape.locked) return;
      handleTabChange("2d");
      canvasRef.current?.resumePolylineEditing(shapeId);
    },
    [handleTabChange, shapeById]
  );

  const closeMobileInspector = useCallback(() => {
    setMobileInspectorOpen(false);
  }, []);

  const handleResumeMobileSelectedPath = useCallback(
    (shapeId?: string) => {
      const targetId =
        shapeId ?? (selection.length === 1 ? selection[0] : undefined);
      const shape = targetId ? shapeById[targetId] : null;
      if (!shape || shape.kind !== "polyline" || shape.locked) return;

      setMobilePathBuilderPinnedOpen(true);
      handleResumeSelectedPath(shape.id);
    },
    [handleResumeSelectedPath, selection, shapeById]
  );

  const openPresetPicker = useCallback(() => {
    setPresetPickerOpen(true);
  }, [setPresetPickerOpen]);

  const handlePresetSelect = useCallback(
    (presetId: string) => {
      setSelection([]);
      setMobileMultiSelectEnabled(false);
      setMobilePathBuilderPinnedOpen(false);
      setActivePresetId(presetId);
      setActiveTool("preset");
      setMobileToolsOpen(false);
      setPresetPickerOpen(false);
    },
    [setActivePresetId, setActiveTool, setPresetPickerOpen, setSelection]
  );

  const handleExportProject = useCallback(
    (projectId: string) => {
      try {
        const exportDesign =
          projectId === design.id ? design : loadProject(projectId);
        if (!exportDesign) {
          toast.error(t("shell.exportFailed"), {
            description: t("shell.exportFailedNoProjectDescription"),
          });
          return;
        }

        const serialized = serializeDesign(exportDesign);
        const baseName = (exportDesign.title.trim() || "track").replace(
          /[^a-z0-9-_]+/gi,
          "_"
        );

        downloadJsonFile(`${baseName}.json`, serialized);
        toast.success(t("shell.exportSuccess"));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : t("shell.exportFailed");
        toast.error(t("shell.exportFailed"), {
          description: t("shell.exportFailedDescription", { message }),
        });
      }
    },
    [design, t]
  );

  return (
    <>
      {!readOnly && (
        <CatalogDialog
          open={catalogOpen}
          onOpenChange={setCatalogOpen}
          onSelect={handlePlacementElementSelect}
          returnFocusRef={catalogReturnFocusRef}
        />
      )}
      <div
        className={`bg-background text-foreground relative flex overflow-hidden ${managedProject ? "h-full min-h-0" : "h-dvh"}`}
      >
        {!readOnly && (
          <Toolbar
            onOpenCatalog={openCatalog}
            onSelectPlacementElement={handlePlacementElementSelect}
            onImport={managedProject ? undefined : () => setImportOpen(true)}
            onExport={() => setExportOpen(true)}
            onOpenProjectManager={
              managedProject ? undefined : () => setProjectManagerOpen(true)
            }
            onOpenPresets={openPresetPicker}
            onFeedback={() => setFeedbackOpen(true)}
            collapsed={sidebarCollapsed}
            onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
          />
        )}

        {/* ── Main column ────────────────────────────────────── */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {readOnly ? (
            <SharedHeader
              tab={tab}
              onTabChange={handleTabChange}
              studioHref={studioHref}
              showObstacleNumbers={showObstacleNumbers}
              onToggleObstacleNumbers={() =>
                setShowObstacleNumbers((current) => !current)
              }
              onFeedback={() => {
                setFeedbackOpen(true);
              }}
            />
          ) : (
            <Header
              tab={tab}
              onTabChange={handleTabChange}
              splitView={
                !readOnly
                  ? {
                      active: split.active,
                      available: split.available,
                      onSelect: openSplitView,
                    }
                  : undefined
              }
              onShare={managedProject ? undefined : () => setShareOpen(true)}
              onExport={() => setExportOpen(true)}
              onImport={managedProject ? undefined : () => setImportOpen(true)}
              onOpenProjectManager={
                managedProject ? undefined : () => setProjectManagerOpen(true)
              }
              onSaveSnapshot={
                managedProject?.onSave ?? (() => void handleManualSave())
              }
              saveLabel={managedProject?.saveLabel}
              onOpenShortcuts={
                isMobile ? undefined : () => setShortcutsOpen(true)
              }
              onFeedback={() => setFeedbackOpen(true)}
              readOnly={false}
              hideTabsOnMobile
              collapsed={sidebarCollapsed}
              onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
              title={design.title || t("shell.untitledTrack")}
              studioHref={studioHref}
              lastSnapshotLabel={lastSnapshotLabel}
              statusLabel={managedProject ? undefined : headerStatus?.label}
              statusTone={headerStatus?.tone}
              onRetrySync={
                isAccountProject && currentProjectSyncMeta?.status === "failed"
                  ? () => void handleSyncProject(design.id)
                  : undefined
              }
              showObstacleNumbers={showObstacleNumbers}
              onToggleObstacleNumbers={() =>
                setShowObstacleNumbers((current) => !current)
              }
              selectionLabel={
                selection.length > 0
                  ? t("statusBar.selected", { count: selection.length })
                  : tab === "3d"
                    ? t("common.preview3d")
                    : t("common.canvas2d")
              }
            />
          )}

          {/* ── Workspace (canvas + inspector) ───────────────── */}
          <EditorWorkspace
            tab={tab}
            canvasAreaRef={canvasAreaRef}
            split={split}
            readOnly={readOnly}
            isMobile={isMobile}
            canvasRef={canvasRef}
            preview3DRef={preview3DRef}
            hasVisited3D={hasVisited3D}
            mobileRulersEnabled={mobileRulersEnabled}
            mobileMultiSelectEnabled={mobileMultiSelectEnabled}
            showObstacleNumbers={showObstacleNumbers}
            mobileGizmoEnabled={mobileGizmoEnabled}
            cursorPos={cursorPos}
            snapActive={snapActive}
            onCursorChange={setCursorPos}
            onDraftPathStateChange={setMobileDraftPathState}
            onSnapChange={setSnapActive}
            onMobileMultiSelectStart={handleMobileMultiSelectStart}
            onFlyModeChange={setMobileFlyModeActive}
            onResumeSelectedPath={handleResumeSelectedPath}
            overlay={
              <EditorStarterOverlay
                readOnly={readOnly}
                isMobile={isMobile}
                shouldShowStarter={shouldShowStarter}
                onDismissStarter={() => setStarterDismissed(true)}
                starterMode={starterMode}
                tab={tab}
                designShapeCount={designShapes.length}
                activeTool={activeTool}
                hasPath={hasPath}
                gateHintDismissed={gateHintDismissed}
                onDismissGateHint={dismissGateHint}
                desktopPathHintDismissed={desktopPathHintDismissed}
                onDismissDesktopPathHint={dismissDesktopPathHint}
                desktopPreviewHintDismissed={desktopPreviewHintDismissed}
                onDismissDesktopPreviewHint={dismissDesktopPreviewHint}
                review3DHintDismissed={review3DHintDismissed}
                onDismissReview3DHint={dismissReview3DHint}
                showPostPathNudge={showPostPathNudge}
                postPathNudgeDismissed={postPathNudgeDismissed}
                onDismissPostPathNudge={dismissPostPathNudge}
                onApplyStarterDesign={applyStarterDesign}
                onApplyStarterLayout={applyStarterLayout}
                onStartPathTool={() => setActiveTool("polyline")}
                onGoTo2DAndStartPath={() => {
                  handleTabChange("2d");
                  setActiveTool("polyline");
                }}
                onShareAndDismissReview={() => {
                  setShareOpen(true);
                  dismissReview3DHint();
                }}
                onGoTo3DAndDismissNudge={() => {
                  handleTabChange("3d");
                  dismissPostPathNudge();
                }}
              />
            }
          />
        </div>

        {isMobile && !readOnly ? (
          <EditorMobilePanels
            activeTool={activeTool}
            activePlacementElementId={activePlacementElementId}
            activePresetLabel={activePresetLabel}
            draftPathActive={mobileDraftPathState.active}
            draftPathClosed={mobileDraftPathState.closed}
            draftPathLength={mobileDraftPathState.length}
            draftPathPointCount={mobileDraftPathState.pointCount}
            hasPath={hasPath}
            pathBuilderPinnedOpen={mobilePathBuilderPinnedOpen}
            mobileInspectorOpen={mobileInspectorOpen}
            mobileToolsOpen={mobileToolsOpen}
            mobileViewOpen={mobileViewOpen}
            mobileMultiSelectEnabled={mobileMultiSelectEnabled}
            snapEnabled={snapEnabled}
            mobileGizmoEnabled={mobileGizmoEnabled}
            mobileObstacleNumbersEnabled={showObstacleNumbers}
            mobileRulersEnabled={mobileRulersEnabled}
            mobileFlyModeActive={mobileFlyModeActive}
            mobilePrecisionStep={mobilePrecisionStep}
            mobilePrecisionStepLabel={mobilePrecisionStepLabel}
            readOnly={readOnly}
            readOnlyMenuOpen={readOnlyMenuOpen}
            studioHref={studioHref}
            singleSelectedShapeLabel={singleSelectedShapeLabel}
            singleSelectionCanNudge={Boolean(
              singleSelectedShape && !selectionLocked
            )}
            singleSelectionCanQuickAdjust={Boolean(
              singleSelectedShape &&
              (!singleSelectedShape.locked ||
                singleSelectedShape.kind !== "polyline")
            )}
            canAddWaypoint={canAddSelectedPolylineWaypoint}
            canDeleteWaypoint={canDeleteSelectedPolylineWaypoint}
            canResumePathEditing={Boolean(
              singleSelectedShape?.kind === "polyline" &&
              !singleSelectedShape.locked
            )}
            singleSelectionCanRotate={singleSelectionCanRotate}
            selectionLocked={selectionLocked}
            selectionHasLockedShapes={selection.some((id) =>
              Boolean(shapeById[id]?.locked)
            )}
            selectedCount={selection.length}
            selectedGroupName={selectedGroupName}
            saveStatusLabel={managedProject?.statusLabel ?? saveStatusLabel}
            tab={tab}
            onCloseInspector={closeMobileInspector}
            onFitView={() => {
              if (tab === "3d") preview3DRef.current?.fitCourse();
              else canvasRef.current?.fitToWindow();
            }}
            onCancelPath={() => {
              canvasRef.current?.cancelDraftPath();
              setMobilePathBuilderPinnedOpen(false);
              setActiveTool("select");
            }}
            onCloseLoop={() => canvasRef.current?.closeDraftLoop()}
            onFinishPath={() => {
              canvasRef.current?.finishDraftPath(false);
              setMobilePathBuilderPinnedOpen(false);
            }}
            onOpenInspector={() => {
              setMobileToolsOpen(false);
              setMobileMultiSelectEnabled(false);
              setMobileInspectorOpen(true);
            }}
            onResumeSelectedPath={handleResumeMobileSelectedPath}
            onOpenReadOnlyMenu={() => setReadOnlyMenuOpen(true)}
            onOpenTools={() => {
              setMobileInspectorOpen(false);
              setMobileViewOpen(false);
              setMobileToolsOpen(true);
            }}
            onOpenView={() => {
              setMobileInspectorOpen(false);
              setMobileToolsOpen(false);
              setMobileViewOpen(true);
            }}
            onUndoPathPoint={() => canvasRef.current?.undoDraftPoint()}
            onDeleteSelection={() => {
              if (!selection.length) return;
              if (hasLockedSelection(selection, shapeById)) {
                showLockedSelectionActionBlockedToast("delete");
                return;
              }
              removeShapes(selection);
            }}
            onAddWaypoint={() => {
              const shape = singleSelectedShape;
              const target = selectedPolylineSegment;
              if (!shape || shape.kind !== "polyline" || !target) return;
              const start = shape.points[target.segmentIndex];
              const nextIndex =
                target.segmentIndex === shape.points.length - 1
                  ? 0
                  : target.segmentIndex + 1;
              const end = shape.points[nextIndex];
              if (!start || !end) return;

              const insertIndex =
                shape.closed && target.segmentIndex === shape.points.length - 1
                  ? shape.points.length
                  : target.segmentIndex + 1;

              insertPolylinePoint(shape.id, insertIndex, {
                x: +target.point.x.toFixed(2),
                y: +target.point.y.toFixed(2),
                z: +(((start.z ?? 0) + (end.z ?? 0)) / 2).toFixed(2),
              });
              setSegmentSelection(null);
              setVertexSelection({ shapeId: shape.id, idx: insertIndex });
            }}
            onGroupSelection={() => {
              if (selection.length < 2) return;
              groupSelection(selection);
            }}
            onDuplicateSelection={() => {
              if (!selection.length) return;
              if (hasLockedSelection(selection, shapeById)) {
                showLockedSelectionActionBlockedToast("duplicate");
                return;
              }
              duplicateShapes(selection);
            }}
            onDeleteWaypoint={() => {
              const shape = singleSelectedShape;
              const target = selectedPolylineVertex;
              if (!shape || shape.kind !== "polyline" || !target) return;
              removePolylinePoint(shape.id, target.idx);
              setVertexSelection(null);
            }}
            onUndo={undo}
            onRedo={redo}
            onNudgeSelection={(dx, dy) => {
              if (!selection.length) return;
              nudgeShapes(selection, dx, dy);
            }}
            onRotateSelection={(delta) => {
              if (!selection.length) return;
              rotateShapes(selection, delta);
            }}
            onToggleSelectionLock={() => {
              if (!selection.length) return;
              setShapesLocked(selection, !selectionLocked);
            }}
            onSetMobileGizmoEnabled={setMobileGizmoEnabled}
            onSetMobileObstacleNumbersEnabled={setShowObstacleNumbers}
            onSetMobileRulersEnabled={setMobileRulersEnabled}
            onToggleSnapEnabled={toggleSnapEnabled}
            onExitMobileMultiSelect={() => {
              setMobileMultiSelectEnabled(false);
              setSelection([]);
            }}
            onOpenCatalog={openCatalog}
            onSelectPlacementElement={handlePlacementElementSelect}
            onSelectTool={(tool) => {
              setSelection([]);
              setMobileMultiSelectEnabled(false);
              if (tool === "preset") {
                setMobileToolsOpen(false);
                setPresetPickerOpen(true);
                return;
              }
              setMobilePathBuilderPinnedOpen(tool === "polyline");
              setActiveTool(tool);
              setMobileToolsOpen(false);
            }}
            onSetMobileToolsOpen={setMobileToolsOpen}
            onSetMobileViewOpen={setMobileViewOpen}
            onSetReadOnlyMenuOpen={setReadOnlyMenuOpen}
            onShare={() => {
              setShareOpen(true);
              setReadOnlyMenuOpen(false);
            }}
            onSetGroupName={(name) => {
              if (!selection.length) return;
              setGroupName(selection, name);
            }}
            onStartFlyThrough={() => {
              handleTabChange("3d");
              setMobileViewOpen(false);
              setPendingFlyThroughStart(true);
            }}
            onUngroupSelection={() => {
              if (!selection.length) return;
              ungroupSelection(selection);
            }}
            onTabChange={(nextTab) => {
              handleTabChange(nextTab);
              if (nextTab !== "2d") {
                setMobilePathBuilderPinnedOpen(false);
              }
              setMobileInspectorOpen(false);
              setMobileToolsOpen(false);
              setMobileViewOpen(false);
              setReadOnlyMenuOpen(false);
            }}
            canUndo={canUndo}
            canRedo={canRedo}
            canUngroupSelection={canUngroupSelection}
          />
        ) : null}

        {isMobile && readOnly ? (
          <SharedMobilePanels
            hasPath={hasPath}
            mobileFlyModeActive={mobileFlyModeActive}
            mobileGizmoEnabled={mobileGizmoEnabled}
            mobileObstacleNumbersEnabled={showObstacleNumbers}
            mobileRulersEnabled={mobileRulersEnabled}
            onFitView={() => {
              if (tab === "3d") preview3DRef.current?.fitCourse();
              else canvasRef.current?.fitToWindow();
            }}
            onSetMobileGizmoEnabled={setMobileGizmoEnabled}
            onSetMobileObstacleNumbersEnabled={setShowObstacleNumbers}
            onSetMobileRulersEnabled={setMobileRulersEnabled}
            onShare={() => {
              setShareOpen(true);
              setReadOnlyMenuOpen(false);
            }}
            onFeedback={() => {
              setReadOnlyMenuOpen(false);
              setFeedbackOpen(true);
            }}
            onStartFlyThrough={() => {
              handleTabChange("3d");
              setPendingFlyThroughStart(true);
            }}
            onTabChange={handleTabChange}
            onSetReadOnlyMenuOpen={setReadOnlyMenuOpen}
            readOnlyMenuOpen={readOnlyMenuOpen}
            saveStatusLabel={managedProject?.statusLabel ?? saveStatusLabel}
            studioHref={studioHref}
            tab={tab}
          />
        ) : null}

        {isMobileLandscape && !readOnly ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-landscape-title"
            aria-describedby="mobile-landscape-description"
            className="fixed inset-0 z-[60] flex overflow-hidden bg-slate-950 p-6 text-center text-white"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgb(148 163 184 / 0.22) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            />
            <motion.div
              aria-hidden="true"
              className="bg-brand-primary/18 absolute inset-0 m-auto size-72 rounded-full blur-3xl"
              animate={
                prefersReducedMotion
                  ? undefined
                  : { opacity: [0.7, 1, 0.7], scale: [0.94, 1.06, 0.94] }
              }
              transition={{ duration: 4, ease: "easeInOut", repeat: Infinity }}
            />

            <motion.div
              className="relative m-auto flex max-w-sm flex-col items-center"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              <motion.div
                className="relative mb-5 flex size-24 items-center justify-center"
                initial={
                  prefersReducedMotion ? false : { rotate: -90, scale: 0.86 }
                }
                animate={{ rotate: 0, scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 180,
                  damping: 17,
                  delay: 0.08,
                }}
              >
                <div className="border-brand-primary/25 bg-brand-primary/10 absolute inset-0 rounded-full border" />
                <div className="border-brand-primary/15 absolute inset-2 rounded-full border" />
                <Smartphone className="text-brand-primary relative size-10 stroke-[1.6]" />
                <motion.span
                  className="bg-brand-primary text-primary-foreground absolute -top-1 -right-1 flex size-8 items-center justify-center rounded-full shadow-[0_8px_24px_rgb(30_147_219_/_0.35)]"
                  initial={prefersReducedMotion ? false : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 260,
                    damping: 18,
                    delay: 0.28,
                  }}
                >
                  <RotateCcw className="size-4 stroke-[2.25]" />
                </motion.span>
              </motion.div>

              <p className="text-brand-primary mb-2 text-[11px] font-semibold tracking-[0.18em] uppercase">
                {t("shell.portraitOnlyEyebrow")}
              </p>
              <h2
                id="mobile-landscape-title"
                className="text-2xl font-semibold tracking-tight text-balance"
              >
                {t("shell.portraitOnlyTitle")}
              </h2>
              <p
                id="mobile-landscape-description"
                className="mt-2 max-w-xs text-sm leading-relaxed text-balance text-white/58"
              >
                {t("shell.portraitOnlyDescription")}
              </p>
            </motion.div>
          </div>
        ) : null}

        <EditorDialogsHost
          isMobile={isMobile}
          activeDesignId={design.id}
          shareOpen={!managedProject && shareOpen}
          onShareOpenChange={setShareOpen}
          hasPath={hasPath}
          shareProjectId={isAccountProject ? design.id : null}
          existingShareMode={existingShareMode}
          onRefreshAccountShares={refreshAccountShares}
          onShareExportJson={() => {
            setShareOpen(false);
            setExportOpen(true);
          }}
          importOpen={!managedProject && importOpen}
          onImportOpenChange={setImportOpen}
          onImportBeforeConfirm={snapshotCurrentDesign}
          onImportBackupCurrent={() => {
            setImportOpen(false);
            setExportOpen(true);
          }}
          exportOpen={exportOpen}
          onExportOpenChange={setExportOpen}
          canvasRef={canvasRef}
          preview3DRef={preview3DRef}
          activeTab={tab}
          exportProjectId={isAccountProject ? design.id : null}
          onExportRequest3DView={(options) => handleTabChange("3d", options)}
          shortcutsOpen={shortcutsOpen}
          onShortcutsOpenChange={setShortcutsOpen}
          newProjectOpen={!managedProject && newProjectOpen}
          onNewProjectOpenChange={setNewProjectOpen}
          newProjectHasContent={Boolean(
            design.title.trim() || designShapes.length
          )}
          onNewProject={() => {
            snapshotCurrentDesign();
            applyStarterDesign("blank");
            setNewProjectOpen(false);
            setMobileToolsOpen(false);
          }}
          onNewProjectBackup={() => {
            setNewProjectOpen(false);
            setExportOpen(true);
          }}
          onNewProjectStarterLayout={(layoutId) => {
            applyStarterLayout(layoutId);
            setNewProjectOpen(false);
          }}
          projectManagerOpen={!managedProject && projectManagerOpen}
          onProjectManagerOpenChange={setProjectManagerOpen}
          onProjectManagerOpenNewProject={openNewProjectDialog}
          onOpenProject={handleOpenProject}
          onOpenAccountProject={
            authUser && cloudProjectsAvailable
              ? handleOpenAccountProjectFromDialog
              : undefined
          }
          onSyncProject={
            authUser && cloudProjectsAvailable ? handleSyncProject : undefined
          }
          onDeleteProject={handleDeleteProject}
          onDeleteProjects={handleDeleteProjects}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDuplicateAccountProject={
            authUser && cloudProjectsAvailable
              ? handleDuplicateAccountProject
              : undefined
          }
          onArchiveAccountProject={
            authUser && cloudProjectsAvailable
              ? handleArchiveAccountProject
              : undefined
          }
          onExportProject={handleExportProject}
          onRestorePoint={handleRestorePoint}
          onDeleteRestorePoint={handleDeleteRestorePoint}
          projects={projects}
          accountProjects={accountProjects}
          accountProjectsLoading={accountProjectsLoading}
          accountProjectsError={accountProjectsError}
          accountShares={accountShares}
          accountSharesLoading={accountSharesLoading}
          onRevokeShare={handleRevokeShare}
          moveBlockedProjectId={
            isAccountProject && headerStatus?.tone !== "success"
              ? design.id
              : undefined
          }
          projectSyncMetaById={projectSyncMetaById}
          syncingProjectId={syncingProjectId}
          restorePoints={restorePoints}
          activeRestorePointId={activeRestorePointId ?? undefined}
          presetPickerOpen={presetPickerOpen}
          onPresetPickerOpenChange={setPresetPickerOpen}
          activePresetId={activePresetId}
          onSelectPreset={handlePresetSelect}
          completeProfileOpen={completeProfileOpen}
          onCompleteProfileOpenChange={handleCompleteProfileOpenChange}
          authUser={authUser}
          onCompleteProfileSave={handleCompleteProfileSave}
          projectVersionConflict={projectVersionConflict}
          onOpenCloudConflictVersion={handleOpenCloudConflictVersion}
          onKeepLocalConflictCopy={handleKeepLocalConflictCopy}
        />

        {!readOnly && !managedProject ? (
          <CommandPalette
            open={commandPaletteOpen}
            onOpenChange={setCommandPaletteOpen}
            activeView={tab}
            hasPath={hasPath}
            onOpenProjects={() => setProjectManagerOpen(true)}
            onOpenAccountSettings={openAccountSettings}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onSwitchView={handleTabChange}
            onStartFlyThrough={() => {
              handleTabChange("3d");
              setPendingFlyThroughStart(true);
            }}
            onShare={() => setShareOpen(true)}
            onExport={() => setExportOpen(true)}
            onImport={() => setImportOpen(true)}
            onFeedback={() => setFeedbackOpen(true)}
          />
        ) : null}

        <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />

        {developerModeEnabled ? <PerformanceHud /> : null}
      </div>
    </>
  );
}
