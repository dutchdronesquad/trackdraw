import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useTranslations } from "use-intl";
import {
  useEffect,
  useMemo,
  type ReactNode,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import styles from "./EditorWorkspace.module.css";
import { cn } from "@/lib/utils";
import { CanvasViewControl } from "./CanvasViewControl";
import { DesktopInspectorPanel } from "./DesktopInspectorPanel";
import { ElementPlacementControl } from "./ElementPlacementControl";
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
import { Spinner } from "@/components/ui/spinner";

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

function Loading3D() {
  const t = useTranslations("editor");

  return (
    <div className="text-muted-foreground/40 flex h-full flex-col items-center justify-center gap-2 text-xs">
      <Spinner className="size-5" />
      {t("shell.loading3d")}
    </div>
  );
}

interface EditorWorkspaceProps {
  tab: EditorView;
  onTabChange: (value: EditorView) => void;
  onOpenSplit: () => void;
  flyMode: boolean;
  canvasAreaRef: RefObject<HTMLDivElement | null>;
  split: ReturnType<typeof useEditorSplitView>[1];
  readOnly: boolean;
  isMobile: boolean;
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
  flyMode,
  canvasAreaRef,
  split,
  readOnly,
  isMobile,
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
  // Cursor updates should only change the status bar, not rebuild the view menu.
  const splitView = useMemo(
    () => ({
      active: split.active,
      available: split.available,
      onSelect: onOpenSplit,
    }),
    [split.active, split.available, onOpenSplit]
  );
  const animateViews = !readOnly && !isMobile;
  const show2D = split.active || tab === "2d";
  const show3D = split.active || tab === "3d";

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      {/* Canvas area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          ref={canvasAreaRef}
          className={cn(
            "bg-canvas relative min-h-0 flex-1 overflow-hidden",
            animateViews && !show2D && !flyMode && "@container/studio3d"
          )}
        >
          {/* 2D: always mounted so export always works; hidden visually when not active */}
          <div
            id="editor-canvas-2d"
            aria-hidden={!show2D}
            inert={!show2D}
            className={cn(
              "absolute inset-0 overflow-hidden",
              animateViews && styles.plan,
              animateViews && "bg-canvas isolate",
              split.active && styles.split,
              split.active && "[--pane-offset:-8px]"
            )}
            style={{
              right: split.active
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
            {show2D && !readOnly ? <ElementPlacementControl /> : null}
          </div>
          {hasVisited3D || show3D ? (
            <div
              aria-hidden={!show3D}
              inert={!show3D}
              className={cn(
                "absolute inset-0 overflow-hidden",
                animateViews && styles.preview,
                animateViews && "isolate",
                split.active && styles.split,
                split.active && "[--pane-offset:8px]"
              )}
              style={{
                left: split.active
                  ? "var(--editor-split-ratio, 50%)"
                  : undefined,
                display: show3D ? "block" : "none",
              }}
            >
              <TrackPreview3D
                key={designLoadVersion}
                ref={preview3DRef}
                active={show3D}
                showObstacleNumbers={showObstacleNumbers}
                onFlyModeChange={onFlyModeChange}
                readOnly={readOnly}
                syncSplitView={split.active}
              />
            </div>
          ) : null}
          {split.active && (
            <EditorViewDivider canvasAreaRef={canvasAreaRef} split={split} />
          )}
          {!readOnly && !isMobile && !(show3D && flyMode) && (
            <CanvasViewControl
              tab={tab}
              onTabChange={onTabChange}
              splitView={splitView}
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
