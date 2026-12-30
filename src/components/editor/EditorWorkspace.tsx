import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useTranslations } from "use-intl";
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { DesktopInspectorPanel } from "./DesktopInspectorPanel";
import { usePlacementHistory } from "@/store/placement-history";
import { useArmedCatalogEntryId } from "./useRecentPlacements";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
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
  canvasAreaRef: RefObject<HTMLDivElement | null>;
  split: ReturnType<typeof useEditorSplitView>[1];
  readOnly: boolean;
  isMobile: boolean;
  canvasRef: RefObject<TrackCanvasHandle | null>;
  preview3DRef: RefObject<TrackPreview3DHandle | null>;
  hasVisited3D: boolean;
  mobileRulersEnabled: boolean;
  mobileLineId?: string | null;
  inspectorTop?: number;
  onInspectWaypoint?: () => void;
  mobileMultiSelectEnabled: boolean;
  showObstacleNumbers: boolean;
  cursorPos: { x: number; y: number } | null;
  snapActive: boolean;
  onCursorChange: (pos: { x: number; y: number } | null) => void;
  onSnapChange: (active: boolean) => void;
  onMobileMultiSelectStart: (shapeId: string) => void;
  onFlyModeChange: (active: boolean) => void;
  onResumeSelectedPath: (shapeId: string) => void;
  overlay?: ReactNode;
}

export function EditorWorkspace({
  tab,
  canvasAreaRef,
  split,
  readOnly,
  isMobile,
  canvasRef,
  preview3DRef,
  hasVisited3D,
  mobileRulersEnabled,
  mobileLineId,
  inspectorTop,
  onInspectWaypoint,
  mobileMultiSelectEnabled,
  showObstacleNumbers,
  cursorPos,
  snapActive,
  onCursorChange,
  onSnapChange,
  onMobileMultiSelectStart,
  onFlyModeChange,
  onResumeSelectedPath,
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
  const show2D = split.active || tab === "2d";
  const show3D = split.active || tab === "3d";
  const mobileCanvas =
    isMobile &&
    show2D &&
    !readOnly &&
    !mobileLineId &&
    !mobileMultiSelectEnabled;
  const armedId = useArmedCatalogEntryId();
  const [repeatId, setRepeatId] = useState<TrackElementCatalogId | null>(null);
  const [lastShapeId, setLastShapeId] = useState<string | null>(null);
  const canRepeatLast = useEditor(
    (s) =>
      !!lastShapeId &&
      s.ui.activeTool === "select" &&
      !s.session.selection.length &&
      !!s.track.design.shapeById[lastShapeId]
  );
  if (lastShapeId && (!mobileCanvas || !canRepeatLast)) setLastShapeId(null);
  if (repeatId && (!mobileCanvas || repeatId !== armedId)) setRepeatId(null);
  const mobilePlacement = useMemo(
    () =>
      mobileCanvas && armedId
        ? {
            repeat: repeatId === armedId,
            onPlaced: (shapeId: string) => {
              const history = usePlacementHistory.getState();
              if (history.recent[0] !== armedId) history.remember(armedId);
              if (repeatId !== armedId) setLastShapeId(shapeId);
            },
          }
        : undefined,
    [mobileCanvas, armedId, repeatId]
  );

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      {/* Canvas area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          ref={canvasAreaRef}
          className="bg-canvas relative min-h-0 flex-1 overflow-hidden"
        >
          {/* 2D: always mounted so export always works; hidden visually when not active */}
          <div
            id="editor-canvas-2d"
            className="absolute inset-0 overflow-hidden"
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
              mobileLineId={mobileLineId}
              inspectorTop={inspectorTop}
              onInspectWaypoint={onInspectWaypoint}
              mobilePlacement={mobilePlacement}
              mobileMultiSelectEnabled={mobileMultiSelectEnabled}
              readOnly={readOnly}
              syncSplitView={split.active}
              showObstacleNumbers={showObstacleNumbers}
            />
            {show2D && !readOnly ? (
              <ElementPlacementControl
                showRecent={!!lastShapeId}
                onDismiss={() => setLastShapeId(null)}
                repeat={!!mobilePlacement?.repeat}
                onToggleRepeat={
                  mobilePlacement
                    ? () => setRepeatId(repeatId ? null : armedId)
                    : undefined
                }
              />
            ) : null}
          </div>
          {hasVisited3D || show3D ? (
            <div
              className="absolute inset-0 overflow-hidden"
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
                onFlyModeChange={onFlyModeChange}
                readOnly={readOnly}
                syncSplitView={split.active}
              />
            </div>
          ) : null}
          {split.active && (
            <EditorViewDivider canvasAreaRef={canvasAreaRef} split={split} />
          )}
          {overlay}
        </div>
        <StatusBar cursorPos={cursorPos} snapActive={snapActive} />
      </div>

      {/* Desktop Inspector */}
      {!readOnly && !isMobile && (
        <DesktopInspectorPanel onResumeSelectedPath={onResumeSelectedPath} />
      )}
    </div>
  );
}
