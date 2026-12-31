import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useTranslations } from "use-intl";
import {
  useCallback,
  useRef,
  useEffect,
  useMemo,
  type ReactNode,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { flushSync } from "react-dom";
import styles from "./EditorWorkspace.module.css";
import { cn } from "@/lib/utils";

import { CanvasViewControl } from "./CanvasViewControl";
import { DesktopInspectorPanel } from "./DesktopInspectorPanel";
import { ElementPlacementControl } from "./ElementPlacementControl";
import { useHiddenLine } from "./RouteSuggestion";
import { DOCK_SPACE } from "@/lib/editor/mobile/dock-mode";
import StatusBar from "./StatusBar";
import { EditorViewDivider } from "./EditorViewDivider";
import type { useEditorSplitView } from "@/hooks/editor/useEditorSplitView";
import type {
  TrackCanvasHandle,
  TrackCanvasProps,
} from "@/components/canvas/editor/TrackCanvas";
import type {
  TrackPreview3DHandle,
  TrackPreview3DProps,
} from "@/components/canvas/editor/TrackPreview3D";
import type { EditorView } from "@/lib/editor/view";
import type { RefObject } from "react";
import { useEditor } from "@/store/editor";
import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loading3D } from "@/components/canvas/editor/Loading3D";

const TrackCanvas = browserLazy<TrackCanvasProps>(
  createClientOnlyFn(() => import("@/components/canvas/editor/TrackCanvas")),
  {}
) as ForwardRefExoticComponent<
  TrackCanvasProps & RefAttributes<TrackCanvasHandle>
>;

function loadTrackPreview3D() {
  return import("@/components/canvas/editor/TrackPreview3D");
}

const TrackPreview3D = browserLazy<TrackPreview3DProps>(
  createClientOnlyFn(() => loadTrackPreview3D()),
  {
    fallback: Loading3D,
  }
) as ForwardRefExoticComponent<
  TrackPreview3DProps & RefAttributes<TrackPreview3DHandle>
>;

interface EditorWorkspaceProps {
  tab: EditorView;
  onTabChange: (value: EditorView) => void;
  onOpenSplit: () => void;
  expandedPane?: boolean;
  onExpandPane?: (view: EditorView) => void;
  flyMode: boolean;
  canvasAreaRef: RefObject<HTMLDivElement | null>;
  split: ReturnType<typeof useEditorSplitView>[1];
  readOnly: boolean;
  isMobile: boolean;
  /** A phone held sideways has its dock beside the canvas. */
  landscape?: boolean;
  canvasRef: RefObject<TrackCanvasHandle | null>;
  preview3DRef: RefObject<TrackPreview3DHandle | null>;
  hasVisited3D: boolean;
  mobileRulersEnabled: boolean;
  mobileMultiSelectEnabled: boolean;
  showObstacleNumbers: boolean;
  cursorPos: { x: number; y: number } | null;
  snapActive: boolean;
  onCursorChange: (pos: { x: number; y: number } | null) => void;
  onSnapChange: (active: boolean) => void;
  onMobileMultiSelectStart: (shapeId: string) => void;
  onFlyModeChange: (active: boolean) => void;
  onResumeSelectedPath: (shapeId: string) => void;
  inspectorCollapsed?: boolean;
  onToggleInspector?: () => void;
  onDrawLine?: () => void;
  onShowNumbers: (value: boolean) => void;
  overlay?: ReactNode;
}

export function EditorWorkspace({
  tab,
  onTabChange,
  onOpenSplit,
  expandedPane,
  onExpandPane,
  flyMode,
  canvasAreaRef,
  split,
  readOnly,
  isMobile,
  landscape = false,
  canvasRef,
  preview3DRef,
  hasVisited3D,
  mobileRulersEnabled,
  mobileMultiSelectEnabled,
  showObstacleNumbers,
  cursorPos,
  snapActive,
  onCursorChange,
  onSnapChange,
  onMobileMultiSelectStart,
  onFlyModeChange,
  onResumeSelectedPath,
  inspectorCollapsed,
  onToggleInspector,
  onDrawLine,
  onShowNumbers,
  overlay,
}: EditorWorkspaceProps) {
  useEffect(() => {
    if (hasVisited3D) return;

    const timeoutId = window.setTimeout(() => {
      void loadTrackPreview3D();
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [hasVisited3D]);

  const designLoadVersion = useEditor((state) => state.ui.designLoadVersion);
  const panes = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const mode = split.active ? "split" : tab;
  const changeView = useCallback(
    (next: EditorView | "split") => {
      // A skipped transition can still run its deferred update. Only apply the latest choice.
      const id = ++requestId.current;
      if (mode === next) return;
      const update = () =>
        next === "split" ? onOpenSplit() : onTabChange(next);
      // Scope snapshots to the canvases so the toolbar stays interactive.
      const area = panes.current as
        | (HTMLDivElement & {
            startViewTransition?: Document["startViewTransition"];
          })
        | null;
      if (
        !area?.startViewTransition ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        update();
        return;
      }

      const retained = mode === "split" ? next : next === "split" ? mode : null;
      const transition = area.startViewTransition({
        types: retained ? [retained === "2d" ? "plan" : "preview"] : [],
        update: () => {
          if (panes.current && id === requestId.current) flushSync(update);
        },
      });
      // Superseded snapshots reject ready.
      void transition.ready.catch(() => {});
    },
    [mode, onOpenSplit, onTabChange]
  );
  // Cursor updates should only change the status bar, not rebuild the view menu.
  const splitView = useMemo(
    () => ({
      layout: split.layout,
      active: split.active,
      available: split.available,
      onSelect: isMobile ? onOpenSplit : () => changeView("split"),
    }),
    [
      split.layout,
      split.active,
      split.available,
      isMobile,
      onOpenSplit,
      changeView,
    ]
  );
  const rows = split.active && split.layout === "rows";
  const columns = split.active && split.layout === "columns";
  const expand = (view: EditorView) =>
    isMobile && (split.active || (expandedPane && tab === view)) && !flyMode ? (
      <ExpandPane
        belowBar={columns && view === "2d"}
        view={view}
        restore={expandedPane}
        onClick={
          expandedPane ? onOpenSplit : () => (onExpandPane ?? onTabChange)(view)
        }
      />
    ) : null;
  const animateViews = !readOnly && !isMobile;
  const show2D = split.active || tab === "2d";
  const show3D = split.active || tab === "3d";
  const docked = isMobile && !readOnly;
  const suggesting = useHiddenLine();
  // The canvas ends just below the rounded corners of the resting dock.
  const dockSpace =
    docked && !flyMode && !suggesting
      ? landscape
        ? {
            paddingRight: `calc(${DOCK_SPACE.right}px + env(safe-area-inset-right))`,
          }
        : {
            paddingBottom: `calc(${DOCK_SPACE.bottom}px + env(safe-area-inset-bottom))`,
          }
      : undefined;

  return (
    <div
      className="relative flex min-h-0 flex-1 overflow-hidden"
      style={dockSpace}
    >
      {/* Canvas area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          ref={canvasAreaRef}
          data-layout={split.active ? split.layout : undefined}
          className="bg-canvas relative min-h-0 flex-1 overflow-hidden"
        >
          <div
            ref={panes}
            className={cn("absolute inset-0", animateViews && styles.panes)}
            data-split={split.active}
          >
            {/* 2D: always mounted so export always works; hidden visually when not active */}
            <div
              id="editor-canvas-2d"
              aria-hidden={!show2D}
              inert={!show2D}
              className={cn(
                "absolute inset-0 overflow-hidden",
                animateViews && styles.plan,
                animateViews && "bg-canvas isolate"
              )}
              style={{
                bottom: rows
                  ? "calc(100% - var(--editor-split-ratio,45%) + 6px)"
                  : undefined,
                right: columns
                  ? "calc(100% - var(--plan-width))"
                  : split.active && !rows
                    ? "calc(100% - var(--editor-split-ratio, 50%))"
                    : undefined,
                visibility: show2D ? "visible" : "hidden",
                pointerEvents: show2D ? "auto" : "none",
              }}
            >
              <TrackCanvas
                ref={canvasRef}
                onCursorChange={onCursorChange}
                onSnapChange={onSnapChange}
                onMobileMultiSelectStart={onMobileMultiSelectStart}
                mobileRulersEnabled={mobileRulersEnabled}
                mobileMultiSelectEnabled={mobileMultiSelectEnabled}
                readOnly={readOnly}
                syncSplitView={split.active}
                showObstacleNumbers={showObstacleNumbers}
              />
              {expand("2d")}
              {show2D && !readOnly && !isMobile ? (
                <ElementPlacementControl />
              ) : null}
            </div>
            {hasVisited3D || show3D ? (
              <div
                aria-hidden={!show3D}
                inert={!show3D}
                className={cn(
                  "absolute inset-0 overflow-hidden",
                  animateViews && styles.preview,
                  animateViews && "isolate"
                )}
                style={{
                  top: rows
                    ? "calc(var(--editor-split-ratio,45%) + 6px)"
                    : undefined,
                  left: columns
                    ? "var(--preview-start)"
                    : split.active && !rows
                      ? "var(--editor-split-ratio, 50%)"
                      : undefined,
                  display: show3D ? "block" : "none",
                }}
              >
                <TrackPreview3D
                  key={designLoadVersion}
                  ref={preview3DRef}
                  active={show3D}
                  expandedPane={isMobile && expandedPane}
                  mobileSplit={
                    isMobile && rows ? "rows" : columns ? "columns" : undefined
                  }
                  showObstacleNumbers={showObstacleNumbers}
                  onFlyModeChange={onFlyModeChange}
                  readOnly={readOnly}
                  syncSplitView={split.active}
                />
                {expand("3d")}
              </div>
            ) : null}
          </div>
          {split.active && !columns && (
            <EditorViewDivider
              key={split.layout}
              canvasAreaRef={canvasAreaRef}
              split={split}
            />
          )}
          {!(show3D && flyMode) && (
            <CanvasViewControl
              tab={tab}
              onTabChange={isMobile ? onTabChange : changeView}
              readOnly={readOnly}
              shortcutsOnly={docked}
              splitView={readOnly ? undefined : splitView}
              showNumbers={showObstacleNumbers}
              onShowNumbers={onShowNumbers}
            />
          )}
          {overlay}
        </div>
        <StatusBar cursorPos={cursorPos} snapActive={snapActive} />
      </div>

      {/* Desktop Inspector */}
      {!readOnly && !isMobile && (
        <DesktopInspectorPanel
          collapsed={inspectorCollapsed}
          onToggleInspector={onToggleInspector}
          onDrawLine={onDrawLine}
          onResumeSelectedPath={onResumeSelectedPath}
        />
      )}
    </div>
  );
}

function ExpandPane({
  belowBar,
  restore,
  view,
  onClick,
}: {
  belowBar: boolean;
  restore?: boolean;
  view: EditorView;
  onClick: () => void;
}) {
  const t = useTranslations("editor.viewModeSwitch");
  return (
    <Button
      type="button"
      size="icon"
      variant="outline"
      aria-label={t(
        restore ? "restoreSplit" : view === "2d" ? "expand2d" : "expand3d"
      )}
      onClick={onClick}
      className={cn(
        "bg-background/90 absolute right-3 z-20 size-9 rounded-xl shadow-sm backdrop-blur",
        belowBar ? "top-16" : "top-3"
      )}
    >
      {restore ? (
        <Minimize2 className="size-4" />
      ) : (
        <Maximize2 className="size-4" />
      )}
    </Button>
  );
}
