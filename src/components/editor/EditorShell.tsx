import { RouteSuggestionProvider } from "./RouteSuggestion";
import { TrackCheckProvider } from "./TrackCheck";
import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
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
import { StudioWelcomeDialog } from "./StudioWelcomeDialog";
import { EditorDialogsHost } from "./EditorDialogsHost";
import type { TrackCanvasHandle } from "@/components/canvas/editor/TrackCanvas";
import type { TrackPreview3DHandle } from "@/components/canvas/editor/TrackPreview3D";
import { toolCatalogEntryIds } from "@/lib/editor/tool-registry";
import { CatalogDialog } from "./CatalogDialog";
import { usePlacementHistory } from "@/store/placement-history";
import { createDefaultDesign, serializeDesign } from "@/lib/track/design";
import type { EditorTool } from "@/lib/editor/tool-registry";
import { loadProject } from "@/lib/projects";
import { downloadJsonFile } from "@/lib/export/download-json";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import {
  useIsMobileLandscape,
  useIsMobileLayout,
  useCompactStudio,
} from "@/hooks/use-mobile";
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
  const { undo, redo, canUndo, canRedo } = useUndoRedo();
  const { enabled: developerModeEnabled } = useDeveloperMode();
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
    removeShapes,
    replaceDesign,
    setShapesLocked,
    ungroupSelection,
  } = useTrackActions();
  const {
    setActiveTool,
    setActivePlacementElementId,
    setActivePresetId,
    toggleSnapEnabled,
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
  const isMobile = useIsMobileLayout();
  const isMobileLandscape = useIsMobileLandscape();
  const { data: authSession } = authClient.useSession();
  const authUser = authSession?.user ?? null;
  const navigate = useNavigate();
  const pathname = useCurrentPath();
  const searchParams = useUrlSearchParams();
  const canvasRef = useRef<TrackCanvasHandle>(null);
  const preview3DRef = useRef<TrackPreview3DHandle>(null);
  const [tab, setTab] = useSyncedEditorView(initialTab);
  const [canvasAreaRef, split] = useEditorSplitView(!readOnly, isMobile);
  const { setRequested: setSplitRequested, open: openSplit } = split;
  const [expandedPane, setExpandedPane] = useState(false);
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
  const [showObstacleNumbers, setShowObstacleNumbers] = useState(readOnly);
  const [mobileMultiSelectEnabled, setMobileMultiSelectEnabled] =
    useState(false);
  const compact = useCompactStudio();
  const wideSidebar = usePersistentBoolean(SIDEBAR_COLLAPSED_STORAGE_KEY);
  const compactSidebar = usePersistentBoolean(
    "trackdraw.compactSidebarCollapsed",
    true
  );
  const [sidebarCollapsed, setSidebarCollapsed] = compact
    ? compactSidebar
    : wideSidebar;
  const [inspectorCollapsed, setInspectorCollapsed] = usePersistentBoolean(
    "trackdraw.inspectorCollapsed"
  );
  const [pendingFlyThroughStart, setPendingFlyThroughStart] = useState(false);
  const [mobileFlyModeActive, setMobileFlyModeActive] = useState(false);
  const [mobileAppMenuOpen, setMobileAppMenuOpen] = useState(false);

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
      setExpandedPane(false);
      if (nextTab === "2d") preview3DRef.current?.stopFlyThrough();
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

  const openSplitView = useCallback(() => {
    if (tab === "3d") {
      handleTabChange("2d");
    } else {
      trackProductEvent(
        "editor.3d_opened",
        { projectId: design.id },
        { oncePerSession: `editor-3d:${design.id}` }
      );
    }
    setHasVisited3D(true);
    setExpandedPane(false);
    openSplit();
  }, [tab, handleTabChange, design.id, openSplit]);

  const mobileSplit =
    isMobile && !readOnly
      ? {
          layout: split.layout,
          active: split.active,
          available: split.available,
          onSelect: openSplitView,
        }
      : undefined;
  const handleMobileTabChange = (nextTab: EditorView) => {
    handleTabChange(nextTab);
    setMobileInspectorOpen(false);
    setMobileToolsOpen(false);
    setMobileViewOpen(false);
  };
  const setActiveEditorTool = useCallback(
    (tool: string) => {
      setActiveTool(tool as EditorTool);
    },
    [setActiveTool]
  );

  const {
    setStarterDismissed,
    shouldShowStarter: starterShouldShow,
    applyStarterLayout,
    applyStarterDesign,
  } = useStarterExperience({
    readOnly: readOnly || Boolean(managedProject),
    authUserId: authUser?.id ?? null,
    cloudProjectsAvailable,
    design,
    designShapeCount: designShapes.length,
    syncDesignToAccount,
    markProjectSyncFailed,
    setSaveStatusLabel,
    replaceDesign,
    handleTabChange: (nextTab) => handleTabChange(nextTab),
    resetSelectionState: () => {
      setSelection([]);
      setMobileMultiSelectEnabled(false);
    },
    setActiveTool: setActiveEditorTool,
    fitCanvas: () => canvasRef.current?.fitToWindow(),
    closeProjectAndToolSurfaces: () => {
      setProjectManagerOpen(false);
      setMobileToolsOpen(false);
    },
    createBlankDesign: createFirstUseBlankDesign,
  });

  const toggleInspector = useCallback(
    () => setInspectorCollapsed((v) => !v),
    [setInspectorCollapsed]
  );
  const drawInspectorLine = useCallback(() => {
    if (tab === "3d" && !split.active) handleTabChange("2d");
    setSelection([]);
    setActiveTool("polyline");
  }, [handleTabChange, setActiveTool, setSelection, split.active, tab]);
  const shouldShowStarter = !managedProject && initialized && starterShouldShow;

  // Returning from an object clears selection but keeps the inspector open.
  useEffect(() => {
    if (selection.length === 0) {
      // oxlint-disable-next-line react/set-state-in-effect -- leave multi-select after deselection
      setMobileMultiSelectEnabled(false);
    }
  }, [selection]);

  useEffect(() => {
    const id =
      activePlacementElementId[activeTool] ?? toolCatalogEntryIds[activeTool];
    if (!readOnly && id) usePlacementHistory.getState().remember(id);
  }, [activeTool, activePlacementElementId, readOnly]);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const catalogReturnFocusRef = useRef<HTMLElement | null>(null);
  const openCatalog = useCallback(() => {
    catalogReturnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setCatalogOpen(true);
  }, []);

  const handlePlacementElementSelect = useCallback(
    (tool: EditorTool, entryId: TrackElementCatalogId) => {
      setSelection([]);
      setMobileMultiSelectEnabled(false);
      usePlacementHistory.getState().remember(entryId);
      setActivePlacementElementId(tool, entryId);
      setActiveTool(tool);
      setMobileToolsOpen(false);
    },
    [
      setActivePlacementElementId,
      setActiveTool,
      setMobileMultiSelectEnabled,
      setMobileToolsOpen,
      setSelection,
    ]
  );

  useEffect(() => {
    if (!pendingFlyThroughStart || (tab !== "3d" && !split.active)) return;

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
  }, [pendingFlyThroughStart, tab, split.active]);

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

  const showSuggestionMap = useCallback(() => {
    setMobileInspectorOpen(false);
    if (tab === "3d" || split.active) handleTabChange("2d");
  }, [tab, split.active, handleTabChange]);
  const reviewSuggestion = useCallback(() => {
    if (isMobile) setMobileInspectorOpen(true);
    else setInspectorCollapsed(false);
  }, [isMobile, setInspectorCollapsed]);
  const studio = (
    <TrackCheckProvider
      enabled={!readOnly}
      draw={drawInspectorLine}
      mobile={isMobile}
      canvas={canvasRef}
      preview={preview3DRef}
      setSheet={setMobileInspectorOpen}
    >
      {!readOnly && (
        <CatalogDialog
          open={catalogOpen}
          onOpenChange={setCatalogOpen}
          onSelect={handlePlacementElementSelect}
          returnFocusRef={catalogReturnFocusRef}
        />
      )}
      <div
        data-mobile-split={isMobile && split.active ? split.layout : undefined}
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
              studioHref={studioHref}
              onFeedback={() => {
                setFeedbackOpen(true);
              }}
            />
          ) : (
            <Header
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
              view={
                isMobile
                  ? { value: tab, onChange: handleMobileTabChange }
                  : undefined
              }
              barHidden={isMobileLandscape}
              appMenuOpen={mobileAppMenuOpen}
              onAppMenuOpenChange={setMobileAppMenuOpen}
              collapsed={sidebarCollapsed}
              onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
              title={design.title || t("shell.untitledTrack")}
              editableTitle={design.title}
              onRenameTitle={(nextTitle) =>
                useEditor.getState().updateDesignMeta({ title: nextTitle })
              }
              studioHref={studioHref}
              lastSnapshotLabel={lastSnapshotLabel}
              statusLabel={managedProject ? undefined : headerStatus?.label}
              statusTone={headerStatus?.tone}
              onRetrySync={
                isAccountProject && currentProjectSyncMeta?.status === "failed"
                  ? () => void handleSyncProject(design.id)
                  : undefined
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
            onTabChange={handleTabChange}
            onOpenSplit={openSplitView}
            expandedPane={expandedPane}
            onExpandPane={(view) => {
              handleTabChange(view);
              setExpandedPane(true);
            }}
            flyMode={mobileFlyModeActive}
            split={split}
            inspectorCollapsed={inspectorCollapsed}
            onToggleInspector={toggleInspector}
            readOnly={readOnly}
            isMobile={isMobile}
            landscape={isMobileLandscape}
            canvasRef={canvasRef}
            preview3DRef={preview3DRef}
            hasVisited3D={hasVisited3D}
            mobileRulersEnabled={mobileRulersEnabled}
            mobileMultiSelectEnabled={mobileMultiSelectEnabled}
            showObstacleNumbers={showObstacleNumbers}
            cursorPos={cursorPos}
            snapActive={snapActive}
            onCursorChange={setCursorPos}
            onSnapChange={setSnapActive}
            onMobileMultiSelectStart={handleMobileMultiSelectStart}
            onFlyModeChange={setMobileFlyModeActive}
            onResumeSelectedPath={handleResumeSelectedPath}
            onShowNumbers={setShowObstacleNumbers}
            onDrawLine={drawInspectorLine}
            overlay={
              <StudioWelcomeDialog
                isMobile={isMobile}
                open={shouldShowStarter}
                onDismiss={() => setStarterDismissed(true)}
                onOpenProject={() => {
                  setStarterDismissed(true);
                  setProjectManagerOpen(true);
                }}
              />
            }
          />
        </div>

        {isMobile && !readOnly ? (
          <EditorMobilePanels
            splitView={mobileSplit}
            landscape={isMobileLandscape}
            hasPath={hasPath}
            mobileInspectorOpen={mobileInspectorOpen}
            mobileToolsOpen={mobileToolsOpen}
            mobileViewOpen={mobileViewOpen}
            mobileMultiSelectEnabled={mobileMultiSelectEnabled}
            snapEnabled={snapEnabled}
            mobileObstacleNumbersEnabled={showObstacleNumbers}
            mobileRulersEnabled={mobileRulersEnabled}
            mobileFlyModeActive={mobileFlyModeActive}
            saveStatusLabel={managedProject?.statusLabel ?? saveStatusLabel}
            tab={tab}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}
            onRedo={redo}
            onCloseInspector={closeMobileInspector}
            onFitView={() => {
              if (tab === "3d" || split.active)
                preview3DRef.current?.fitCourse();
              if (tab === "2d") canvasRef.current?.fitToWindow();
            }}
            onOpenAppMenu={
              managedProject ? undefined : () => setMobileAppMenuOpen(true)
            }
            onOpenInspector={() => {
              setMobileToolsOpen(false);
              setMobileMultiSelectEnabled(false);
              setMobileInspectorOpen(true);
            }}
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
            onResumeSelectedPath={handleResumeMobileSelectedPath}
            onFinishDrawing={(closed) =>
              canvasRef.current?.finishDrawing?.(closed)
            }
            onCancelDrawing={() => canvasRef.current?.cancelDrawing?.()}
            onDeleteSelection={() => {
              if (!selection.length) return;
              if (hasLockedSelection(selection, shapeById)) {
                showLockedSelectionActionBlockedToast("delete");
                return;
              }
              removeShapes(selection);
            }}
            onDuplicateSelection={() => {
              if (!selection.length) return;
              if (hasLockedSelection(selection, shapeById)) {
                showLockedSelectionActionBlockedToast("duplicate");
                return;
              }
              duplicateShapes(selection);
            }}
            onGroupSelection={() => {
              if (selection.length > 1) groupSelection(selection);
            }}
            onUngroupSelection={() => {
              if (selection.length) ungroupSelection(selection);
            }}
            onToggleSelectionLock={() => {
              if (selection.length)
                setShapesLocked(selection, !selectionLocked);
            }}
            onSetMobileObstacleNumbersEnabled={setShowObstacleNumbers}
            onSetMobileRulersEnabled={setMobileRulersEnabled}
            onToggleSnapEnabled={toggleSnapEnabled}
            onStartMultiSelect={handleMobileMultiSelectStart}
            onExitMobileMultiSelect={() => {
              setMobileMultiSelectEnabled(false);
              setSelection([]);
            }}
            onSelectPlacementElement={handlePlacementElementSelect}
            onSelectTool={(tool) => {
              setSelection([]);
              setMobileMultiSelectEnabled(false);
              setActiveTool(tool);
              setMobileToolsOpen(false);
            }}
            onSetMobileToolsOpen={setMobileToolsOpen}
            onSetMobileViewOpen={setMobileViewOpen}
            onStartFlyThrough={() => {
              if (!split.active) handleTabChange("3d");
              setMobileViewOpen(false);
              setPendingFlyThroughStart(true);
            }}
            onTabChange={handleMobileTabChange}
          />
        ) : null}

        {isMobile && readOnly ? (
          <SharedMobilePanels
            hasPath={hasPath}
            mobileFlyModeActive={mobileFlyModeActive}
            mobileObstacleNumbersEnabled={showObstacleNumbers}
            mobileRulersEnabled={mobileRulersEnabled}
            onFitView={() => {
              if (tab === "3d" || split.active)
                preview3DRef.current?.fitCourse();
              if (tab === "2d") canvasRef.current?.fitToWindow();
            }}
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

            onSetReadOnlyMenuOpen={setReadOnlyMenuOpen}
            readOnlyMenuOpen={readOnlyMenuOpen}
            saveStatusLabel={managedProject?.statusLabel ?? saveStatusLabel}
            studioHref={studioHref}
            tab={tab}
          />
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
          onNewProject={(options) => {
            snapshotCurrentDesign();
            if (options.starter)
              applyStarterLayout(options.starter, options.title);
            else applyStarterDesign(options);
            setNewProjectOpen(false);
            setMobileToolsOpen(false);
          }}
          onNewProjectBackup={() => {
            setNewProjectOpen(false);
            setExportOpen(true);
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
    </TrackCheckProvider>
  );
  return readOnly ? (
    studio
  ) : (
    <RouteSuggestionProvider
      design={design}
      visible={tab === "2d" || split.active}
      showMap={showSuggestionMap}
      review={reviewSuggestion}
    >
      {studio}
    </RouteSuggestionProvider>
  );
}
