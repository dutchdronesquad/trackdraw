import { PassageHighlights } from "@/components/canvas/preview3d/PassageHighlights";
import { useRaceLineDraft } from "./useRaceLineDraft";
import { previewPassages } from "@/lib/track/passages";
import { deriveTurns } from "@/lib/track/turns";
import { LineInsertion3D } from "./LineInsertion3D";
import { RaceLinePointMenu, positionPointMenu } from "./RaceLinePointMenu";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import type { PolylinePoint } from "@/lib/types";
import { useFpvSettings } from "@/store/fpv-settings";
import { createClientOnlyFn } from "@tanstack/react-start";

import { FlagMotion } from "@/components/canvas/preview3d/flag-motion";

import {
  Canvas,
  useFrame,
  useStore,
  type ThreeEvent,
} from "@react-three/fiber";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  Suspense,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { PRESENTATION_FOV, type CameraFrame } from "@/lib/track/camera-framing";
import {
  OrbitCamera,
  type FrameTrack,
} from "@/components/canvas/preview3d/OrbitCamera";
import { PreviewEnvironment } from "@/components/canvas/preview3d/preview-environment";
import { useOutdoorQuality } from "@/store/presentation";
import { PreviewViewControl } from "@/components/canvas/preview3d/presentation-control";
import { GroundMarkers3D } from "@/components/canvas/preview3d/GroundMarkers3D";
import { useGroundMarkerPreview } from "@/components/canvas/preview3d/ground-marker-controls";
import { SCENE_3D_THEME } from "@/components/canvas/preview3d/theme";
import { useIsMobileLayout, useIsTouchDevice } from "@/hooks/use-mobile";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import { useTheme } from "@/hooks/useTheme";
import type {
  DiveGateShape,
  FlagShape,
  GateShape,
  LadderShape,
  TowerShape,
} from "@/lib/types";
import {
  selectDesignShapes,
  selectHasPath,
  selectSelectedPolyline,
  selectShapeRecordMap,
} from "@/store/selectors";
import {
  getTrackElementCatalogEntry,
  getTrackElementCatalogIdentity,
} from "@/lib/track/elements/catalog";
import { px2m } from "@/lib/track/units";
import { has3dRotateHandle } from "@/lib/track/items/registry";
import {
  getDiveGateVisualSpec,
  getTowerElevationMax,
  getTowerElevationMin,
} from "@/lib/track/elements/visual";
import { useEditor } from "@/store/editor";
import {
  useSessionActions,
  useTrackActions,
  useUiActions,
} from "@/store/actions";
import {
  CameraCapture,
  MemoShape3D,
  ScreenshotHelper,
  useCatalogTextureWarmup,
} from "@/components/canvas/preview3d/shared-scene";
import {
  DiveGateElevationHandle3D,
  DiveGateTiltHandle3D,
  GateRotateHandle3D,
  LadderElevationHandle3D,
  PolylineElevationHandles3D,
  TowerElevationHandle3D,
} from "@/components/canvas/editor/edit-scene-content";
import {
  CameraFramingOverlay,
  FieldWatermark,
  FlyThroughControlsOverlay,
  TrackPreview3DHintOverlays,
} from "@/components/canvas/preview3d/overlays";
import {
  EDGES,
  generateExportConfigForCatalog,
  getCurrentEdgeForPanel,
  getEffectiveFlips,
  getPanelsForCatalog,
  setEdge,
  toggleFlip,
  useOverrideVersion,
} from "@/components/canvas/preview3d/texture-debug";
import type { TexturePanelEdge } from "@/lib/track/elements/catalog";
import { resolveDiveGateElevation } from "@/lib/track/render3d-layout";
import { useDeveloperMode } from "@/hooks/account/useDeveloperMode";
import { useTrackPreview3DInteractions } from "@/components/canvas/editor/useTrackPreview3DInteractions";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "use-intl";
import { browserLazy } from "@/lib/browser-lazy";

const PREVIEW_CAMERA = { fov: PRESENTATION_FOV, near: 0.1, far: 500 };

const DroneCamera = browserLazy<
  Parameters<
    typeof import("@/components/canvas/preview3d/flythrough").DroneCamera
  >[0]
>(
  createClientOnlyFn(() =>
    import("@/components/canvas/preview3d/flythrough").then((mod) => ({
      default: mod.DroneCamera,
    }))
  ),
  {}
);

const POPUP_TRANSITION = { duration: 0.16, ease: [0.22, 1, 0.36, 1] as const };

function SyncSplitCanvasSize() {
  const store = useStore();

  useEffect(() => {
    const { gl } = store.getState();
    const viewport = gl.domElement.parentElement;
    if (!viewport) return;

    // Resizing clears the WebGL buffer. Draw the scene in the same update,
    // after Fiber has resized the renderer and recalculated the projection.
    const unsubscribe = store.subscribe(
      ({ size, viewport, scene, camera }, previous) => {
        if (
          size.width !== previous.size.width ||
          size.height !== previous.size.height ||
          viewport.dpr !== previous.viewport.dpr
        ) {
          gl.render(scene, camera);
        }
      }
    );

    // The pane moves outside React during the drag. Resize the renderer and
    // camera together when the browser lays out the pane.
    const observer = new ResizeObserver(() => {
      const { width, height, top, left } = viewport.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const { size, setSize } = store.getState();
      if (
        size.width !== width ||
        size.height !== height ||
        size.top !== top ||
        size.left !== left
      ) {
        setSize(width, height, top, left);
      }
    });
    observer.observe(viewport);
    return () => {
      observer.disconnect();
      unsubscribe();
    };
  }, [store]);

  return null;
}

function TextureDebugPopup({ catalogId }: { catalogId: string }) {
  const t = useTranslations("editor.textureDebug");
  useOverrideVersion();
  const theme = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const panels = getPanelsForCatalog(catalogId);
  const [copied, setCopied] = useState(false);
  const isDark = theme === "dark";

  function handleCopy() {
    void navigator.clipboard.writeText(
      generateExportConfigForCatalog(catalogId)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const panelClass = isDark
    ? "border-[#2b3443] bg-[#0f1726]/88 text-slate-50 shadow-[0_32px_96px_rgba(2,6,23,0.52)] backdrop-blur-md"
    : "border-[#c8d4e5] bg-[#eef3f9]/88 text-slate-900 shadow-[0_28px_84px_rgba(15,23,42,0.22)] backdrop-blur-md";
  const titleClass = isDark ? "text-sky-200/88" : "text-sky-700";
  const bodyClass = isDark ? "text-white/54" : "text-slate-600";
  const buttonClass = isDark
    ? "border-white/10 bg-white/[0.05] text-white/76 hover:border-white/18 hover:bg-white/[0.08] hover:text-white"
    : "border-slate-900/10 bg-white/72 text-slate-700 hover:border-slate-900/16 hover:bg-white hover:text-slate-950";
  const rowClass = isDark ? "bg-white/[0.035]" : "bg-slate-900/[0.045]";
  const segClass = isDark
    ? "border-white/6 bg-white/[0.03]"
    : "border-black/6 bg-black/[0.025]";
  const segActive = isDark
    ? "bg-white/12 text-white"
    : "bg-white text-slate-900 shadow-sm";
  const segIdle = isDark
    ? "text-white/36 hover:bg-white/6 hover:text-white/70"
    : "text-slate-400 hover:bg-black/5 hover:text-slate-700";
  const flipActive = isDark
    ? "border-sky-400/35 bg-sky-500/15 text-sky-300"
    : "border-sky-500/30 bg-sky-500/10 text-sky-600";

  return (
    <motion.div
      initial={
        prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.988 }
      }
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={POPUP_TRANSITION}
      className={`absolute top-3 right-3 z-20 w-74 max-w-[calc(100vw-1.5rem)] rounded-2xl border ${panelClass}`}
    >
      {/* Header — same structure as the Developer HUD */}
      <div className="border-b border-current/8 px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p
              className={`text-[9px] font-semibold tracking-[0.2em] uppercase ${titleClass}`}
            >
              {t("title")}
            </p>
            <p className={`mt-1 truncate text-[11px] ${bodyClass}`}>
              {catalogId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className={`shrink-0 rounded-md border px-2 py-1 text-[9px] font-medium tracking-[0.04em] transition-colors select-none ${
              copied
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-400"
                : buttonClass
            }`}
          >
            {copied ? `✓ ${t("copied")}` : t("copyConfig")}
          </button>
        </div>
      </div>

      {/* Panel rows */}
      <div className="space-y-1.5 p-3">
        {panels.length === 0 ? (
          <p className={`py-1 text-center text-[11px] ${bodyClass}`}>
            {t("noPanels")}
          </p>
        ) : (
          panels.map((panel) => {
            const current = getCurrentEdgeForPanel(catalogId, panel.panelName);
            const flips = getEffectiveFlips(
              catalogId,
              panel.panelName,
              panel.baseFlipX,
              panel.baseFlipY
            );
            return (
              <div
                key={panel.panelName}
                className={`rounded-lg px-2.5 py-2 ${rowClass}`}
              >
                {/* Row header: name + flip toggles */}
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px]">{panel.panelName}</span>
                  <div className="flex items-center gap-1">
                    <span className={`mr-0.5 text-[9px] ${bodyClass}`}>
                      {t("flip")}
                    </span>
                    {(["x", "y"] as const).map((axis) => {
                      const active = axis === "x" ? flips.flipX : flips.flipY;
                      return (
                        <button
                          key={axis}
                          type="button"
                          onClick={() =>
                            toggleFlip(catalogId, panel.panelName, axis)
                          }
                          className={`rounded-md border px-2 py-0.5 text-[9px] font-medium tracking-[0.04em] transition-colors select-none ${
                            active ? flipActive : buttonClass
                          }`}
                        >
                          {axis.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {/* Edge segmented control */}
                <div
                  className={`flex gap-0.5 rounded-md border p-0.5 ${segClass}`}
                >
                  {(EDGES as TexturePanelEdge[]).map((edge) => (
                    <button
                      key={edge}
                      type="button"
                      onClick={() => setEdge(catalogId, panel.panelName, edge)}
                      className={`flex-1 rounded py-1 text-[10px] font-medium transition-all select-none ${
                        current === edge ? segActive : segIdle
                      }`}
                    >
                      {edge}
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}

export interface TrackPreview3DHandle {
  screenshot: () => string;
  getCameraView: () => THREE.PerspectiveCamera | null;
  fitCourse: () => void;
  startFlyThrough: () => void;
  stopFlyThrough: () => void;
}

export interface TrackPreview3DProps {
  active?: boolean;
  onFlyModeChange?: (active: boolean) => void;
  readOnly?: boolean;
  syncSplitView?: boolean;
}

function ProjectPointMenu({
  point,
  center,
  element,
}: {
  point: PolylinePoint;
  center?: PolylinePoint;
  element: React.RefObject<HTMLDivElement | null>;
}) {
  const projected = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const menu = element.current;
    if (!menu) return;
    projected
      .set(point.x, (point.z ?? 0) + POLYLINE_3D_HEIGHT_OFFSET, point.y)
      .project(camera);
    const { x, y, z } = projected;
    const preferLeft =
      center &&
      projected
        .set(center.x, (center.z ?? 0) + POLYLINE_3D_HEIGHT_OFFSET, center.y)
        .project(camera).x > x;
    menu.toggleAttribute(
      "hidden",
      Math.abs(z) > 1 || Math.abs(x) > 1 || Math.abs(y) > 1
    );
    if (!menu.hidden)
      positionPointMenu(
        menu,
        ((x + 1) * size.width) / 2,
        ((1 - y) * size.height) / 2,
        size.width,
        size.height,
        Boolean(preferLeft)
      );
  });
  return null;
}

const TrackPreview3D = forwardRef<TrackPreview3DHandle, TrackPreview3DProps>(
  function TrackPreview3D(
    {
      active = true,
      onFlyModeChange,
      readOnly = false,
      syncSplitView = false,
    }: TrackPreview3DProps,
    ref
  ) {
    usePerfMetric("render:TrackPreview3D");

    const field = useEditor((state) => state.track.design.field);
    const selection = useEditor((state) => state.session.selection);
    const {
      setSelection,
      pauseHistory,
      resumeHistory,
      beginInteraction,
      endInteraction,
    } = useSessionActions();
    const { setPolylinePoints, updateShape } = useTrackActions();
    const { setLiveShapePatch, clearLiveShapePatch } = useUiActions();
    const committed = useEditor(selectDesignShapes);
    const draft = useRaceLineDraft(syncSplitView && !readOnly);
    const designShapes = useMemo(
      () =>
        draft
          ? [draft, ...committed.filter((shape) => shape.id !== draft.id)]
          : committed,
      [committed, draft]
    );
    const shapeById = useEditor(selectShapeRecordMap);
    const rotationSession = useEditor((state) =>
      syncSplitView ? state.ui.rotationSession : null
    );
    const groupDragPreview = useEditor((state) =>
      syncSplitView ? state.ui.groupDragPreview : null
    );
    const liveShapePatches = useEditor((state) => state.ui.liveShapePatches);
    const shapes = useMemo(() => {
      if (
        !rotationSession &&
        !groupDragPreview &&
        !Object.keys(liveShapePatches).length
      ) {
        return designShapes;
      }
      const groupIds = new Set(groupDragPreview?.ids);
      const dx = px2m(groupDragPreview?.dx ?? 0, field.ppm);
      const dy = px2m(groupDragPreview?.dy ?? 0, field.ppm);
      return designShapes.map((shape) => {
        const inDraggedGroup = !shape.locked && groupIds.has(shape.id);
        const preview = liveShapePatches[shape.id];
        const patch =
          syncSplitView || preview?.kind === "polyline" ? preview : undefined;
        if (shape.kind === "polyline") {
          if (inDraggedGroup) {
            return {
              ...shape,
              points: shape.points.map((point) => ({
                ...point,
                x: point.x + dx,
                y: point.y + dy,
              })),
            };
          }
          return patch?.kind === "polyline" && (patch.points || patch.leadIn)
            ? { ...shape, ...patch }
            : previewPassages(
                shape,
                shapeById,
                liveShapePatches,
                rotationSession
              );
        }
        const x = inDraggedGroup ? shape.x + dx : (preview?.x ?? shape.x);
        const y = inDraggedGroup ? shape.y + dy : (preview?.y ?? shape.y);
        const rotation =
          rotationSession?.shapeId === shape.id
            ? rotationSession.previewRotation
            : shape.rotation;
        return x === shape.x && y === shape.y && rotation === shape.rotation
          ? shape
          : { ...shape, x, y, rotation };
      });
    }, [
      designShapes,
      shapeById,
      field.ppm,
      groupDragPreview,
      liveShapePatches,
      syncSplitView,
      rotationSession,
    ]);
    // Markers follow the saved design, not the live preview during drags.
    const groundMarkers = useGroundMarkerPreview(committed, field);
    useCatalogTextureWarmup(committed);
    const hasPath = useEditor(selectHasPath) || !!draft;

    const selectedPolyline = useEditor(selectSelectedPolyline);
    const vertex = useEditor((state) => state.ui.vertexSelection);
    const railRef = useRef<HTMLDivElement>(null);
    const editableSelectedPolyline =
      selectedPolyline && !selectedPolyline.locked ? selectedPolyline : null;
    const theme = useTheme();
    const isMobile = useIsTouchDevice();
    const mobileLayout = useIsMobileLayout();
    const outdoorQuality = useOutdoorQuality(isMobile, shapes.length, field);
    const { enabled: devMode } = useDeveloperMode();
    const t = SCENE_3D_THEME[theme];

    const [flyMode, setFlyMode] = useState(false);
    const [playing, setPlaying] = useState(false);
    const fpvSettings = useFpvSettings((state) => state.settings);
    const finishFlyThrough = useCallback(() => setPlaying(false), []);
    const unavailableFlyThrough = useCallback(() => {
      setFlyMode(false);
      setPlaying(false);
    }, []);
    const screenshotFnRef = useRef<(() => string) | null>(null);
    const orbitControlsRef = useRef<OrbitControlsImpl | null>(null);
    const frameTrackRef = useRef<FrameTrack | null>(null);
    const frameCamera = useCallback<FrameTrack>(
      (itemId, view) => frameTrackRef.current?.(itemId, view),
      []
    );
    const savedOrbitFrame = useRef<CameraFrame | null>(null);
    const selectionRef = useRef(selection);
    const selectedIdSet = useMemo(() => new Set(selection), [selection]);

    const selectedDebugCatalogId = useMemo(() => {
      if (!devMode || selection.length !== 1) return null;
      const shape = shapeById[selection[0]];
      return getTrackElementCatalogIdentity(shape?.meta)?.elementId ?? null;
    }, [devMode, selection, shapeById]);

    const {
      containerRef,
      cameraRef,
      diveGateElevationDrag,
      diveGateElevationDragValueRef,
      dragRotationGroupRef,
      elevationDrag,
      handleCameraCapture,
      handleContainerMouseDownCapture,
      handleDiveGateElevationDragStart,
      handleElevationDragStart,
      handleLadderElevationDragStart,
      handleRotateDragStart,
      handleTiltDragStart,
      handleTowerElevationDragStart,
      isMiddleMousePanning,
      ladderElevationDrag,
      ladderElevationDragValueRef,
      previewPolyline,
      rotationDrag,
      rotationDragValueRef,
      tiltDrag,
      tiltDragValueRef,
      towerElevationDrag,
      towerElevationDragValueRef,
    } = useTrackPreview3DInteractions({
      beginInteraction,
      endInteraction,
      pauseHistory,
      resumeHistory,
      selectedPolyline: editableSelectedPolyline,
      setPolylinePoints,
      setSelection,
      setLiveShapePatch,
      clearLiveShapePatch,
      shapeById,
      syncSplitView,
      updateShape,
    });

    const hasSelectedRotatable = useMemo(
      () =>
        shapes.some(
          (shape) =>
            selectedIdSet.has(shape.id) &&
            !shape.locked &&
            has3dRotateHandle(shape)
        ),
      [selectedIdSet, shapes]
    );
    const hasSelectedTiltableDiveGate = useMemo(
      () =>
        shapes.some(
          (shape) =>
            selectedIdSet.has(shape.id) &&
            shape.kind === "divegate" &&
            !shape.locked &&
            !getDiveGateVisualSpec(shape)
        ),
      [selectedIdSet, shapes]
    );
    const isManipulating = Boolean(
      elevationDrag ||
      rotationDrag ||
      tiltDrag ||
      ladderElevationDrag ||
      towerElevationDrag ||
      diveGateElevationDrag
    );
    const showMiddleMousePanningCursor =
      isMiddleMousePanning && !isMobile && !flyMode && !isManipulating;
    const focusItemId =
      selection.length === 1 && shapeById[selection[0]]
        ? selection[0]
        : undefined;

    useEffect(() => {
      selectionRef.current = selection;
    }, [selection]);

    useEffect(() => {
      onFlyModeChange?.(flyMode);
    }, [flyMode, onFlyModeChange]);

    useImperativeHandle(ref, () => ({
      screenshot: () => screenshotFnRef.current?.() ?? "",
      fitCourse: () => frameTrackRef.current?.(),
      getCameraView: () =>
        cameraRef.current instanceof THREE.PerspectiveCamera
          ? cameraRef.current.clone()
          : null,
      startFlyThrough: () => {
        if (!hasPath) return;
        setFlyMode(true);
        setPlaying(true);
      },
      stopFlyThrough: () => {
        setFlyMode(false);
        setPlaying(false);
      },
    }));

    const handleScreenshotReady = useCallback((fn: () => string) => {
      screenshotFnRef.current = fn;
    }, []);

    const handleShapeSelect = useCallback(
      (event: ThreeEvent<MouseEvent>, shapeId: string) => {
        event.stopPropagation();
        if (event.delta > 3 || !shapeId) return;

        if (event.ctrlKey || event.metaKey || event.shiftKey) {
          const current = new Set(selectionRef.current);
          if (current.has(shapeId)) current.delete(shapeId);
          else current.add(shapeId);
          setSelection(Array.from(current));
          return;
        }

        setSelection([shapeId]);
      },
      [setSelection]
    );

    const line =
      previewPolyline &&
      !elevationDrag &&
      liveShapePatches[previewPolyline.id]?.kind === "polyline"
        ? shapes.find(
            (shape) =>
              shape.id === previewPolyline.id && shape.kind === "polyline"
          )
        : previewPolyline;
    const displayLine = line?.kind === "polyline" ? line : null;
    const index =
      active &&
      !readOnly &&
      !flyMode &&
      vertex &&
      vertex.shapeId === displayLine?.id
        ? vertex.idx
        : -1;
    const selectedPoint = displayLine?.points[index];
    const center = useMemo(
      () =>
        displayLine && selectedPoint?.turnRadius
          ? deriveTurns(displayLine.points, displayLine.closed)[index]?.center
          : undefined,
      [index, displayLine, selectedPoint]
    );
    const startFlyThrough = useCallback(() => {
      setFlyMode(true);
      setPlaying(true);
    }, []);

    return (
      <div
        ref={containerRef}
        className="relative h-full w-full"
        style={{
          background: t.bg,
          overscrollBehaviorX: "none",
          overscrollBehaviorY: "none",
          touchAction: "none",
          cursor: showMiddleMousePanningCursor ? "grabbing" : undefined,
        }}
        onMouseDownCapture={(event) =>
          handleContainerMouseDownCapture(
            event,
            isMobile || flyMode || isManipulating
          )
        }
      >
        <Canvas
          // react-use-measure also applies the scroll debounce to its resize observer.
          resize={syncSplitView ? { debounce: 0 } : undefined}
          shadows="percentage"
          dpr={outdoorQuality === "low" ? 1 : [1, 2]}
          camera={PREVIEW_CAMERA}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
        >
          {syncSplitView && <SyncSplitCanvasSize />}
          <PreviewEnvironment
            field={field}
            theme={t}
            outdoorQuality={outdoorQuality}
            onGroundClick={(event) => {
              event.stopPropagation();
              if (event.delta > 3) return;
              setSelection([]);
            }}
          />

          {groundMarkers.preview && !isManipulating ? (
            <GroundMarkers3D markers={groundMarkers.preview.markers} />
          ) : null}

          {!isManipulating && <PassageHighlights shapes={shapes} />}
          <FlagMotion playing={active && (!flyMode || playing)}>
            {shapes.map((shape) => (
              <Suspense key={shape.id} fallback={null}>
                {shape.id === displayLine?.id &&
                displayLine &&
                !readOnly &&
                !flyMode &&
                !elevationDrag ? (
                  <LineInsertion3D path={displayLine}>
                    <MemoShape3D
                      shape={displayLine}
                      theme={t}
                      isSelected
                      onSelect={handleShapeSelect}
                    />
                  </LineInsertion3D>
                ) : (
                  <MemoShape3D
                    isSelected={selectedIdSet.has(shape.id)}
                    onSelect={handleShapeSelect}
                    theme={t}
                    shape={
                      elevationDrag?.shapeId === shape.id && previewPolyline
                        ? previewPolyline
                        : shape
                    }
                    outerRef={
                      rotationDrag?.shapeId === shape.id
                        ? dragRotationGroupRef
                        : undefined
                    }
                    tiltDragRef={
                      tiltDrag?.shapeId === shape.id
                        ? tiltDragValueRef
                        : undefined
                    }
                    elevationOverrideRef={
                      ladderElevationDrag?.shapeId === shape.id
                        ? ladderElevationDragValueRef
                        : towerElevationDrag?.shapeId === shape.id
                          ? towerElevationDragValueRef
                          : diveGateElevationDrag?.shapeId === shape.id
                            ? diveGateElevationDragValueRef
                            : undefined
                    }
                  />
                )}
              </Suspense>
            ))}
          </FlagMotion>

          {selectedPoint && (
            <ProjectPointMenu
              center={center}
              point={selectedPoint}
              element={railRef}
            />
          )}
          {displayLine && !flyMode && !readOnly ? (
            <PolylineElevationHandles3D
              isMobile={isMobile}
              path={displayLine}
              activeIndex={
                elevationDrag?.leadIn ? null : (elevationDrag?.idx ?? null)
              }
              onDragStart={handleElevationDragStart}
            />
          ) : null}

          {!flyMode &&
            !readOnly &&
            shapes.map((shape) => {
              if (
                !selectedIdSet.has(shape.id) ||
                shape.locked ||
                shape.kind !== "ladder"
              ) {
                return null;
              }
              const catalogEntry = getTrackElementCatalogEntry(
                getTrackElementCatalogIdentity(shape.meta)?.elementId
              );
              if (
                catalogEntry?.kind === "ladder" &&
                catalogEntry.editable?.dimensions === false
              ) {
                return null;
              }
              return (
                <LadderElevationHandle3D
                  key={`ladder-elevation-${shape.id}`}
                  shape={shape}
                  onDragStart={(event) =>
                    handleLadderElevationDragStart(
                      event,
                      shape.id,
                      shape.elevation ?? 0
                    )
                  }
                  isDragging={ladderElevationDrag?.shapeId === shape.id}
                  isMobile={isMobile}
                  elevationOverrideRef={ladderElevationDragValueRef}
                />
              );
            })}

          {!flyMode &&
            !readOnly &&
            shapes.map((shape) => {
              if (
                !selectedIdSet.has(shape.id) ||
                shape.locked ||
                shape.kind !== "tower"
              ) {
                return null;
              }
              const catalogEntry = getTrackElementCatalogEntry(
                getTrackElementCatalogIdentity(shape.meta)?.elementId
              );
              if (
                catalogEntry?.kind === "tower" &&
                catalogEntry.editable?.dimensions === false
              ) {
                return null;
              }
              return (
                <TowerElevationHandle3D
                  key={`tower-elevation-${shape.id}`}
                  shape={shape}
                  onDragStart={(event) =>
                    handleTowerElevationDragStart(
                      event,
                      shape.id,
                      shape.elevation ?? 0
                    )
                  }
                  isDragging={towerElevationDrag?.shapeId === shape.id}
                  isMobile={isMobile}
                  elevationOverrideRef={towerElevationDragValueRef}
                  elevationMin={getTowerElevationMin(shape)}
                  elevationMax={getTowerElevationMax(shape)}
                />
              );
            })}

          {!flyMode &&
            !readOnly &&
            shapes.map((shape) => {
              if (
                !selectedIdSet.has(shape.id) ||
                shape.locked ||
                shape.kind !== "divegate"
              ) {
                return null;
              }
              const visual = getDiveGateVisualSpec(shape);
              const elevationVariant =
                visual?.variant === "arch" || visual?.variant === "launch"
                  ? visual.variant
                  : "generic";
              return (
                <DiveGateElevationHandle3D
                  key={`divegate-elevation-${shape.id}`}
                  shape={shape}
                  onDragStart={(event) =>
                    handleDiveGateElevationDragStart(
                      event,
                      shape.id,
                      resolveDiveGateElevation(
                        shape.elevation,
                        elevationVariant
                      )
                    )
                  }
                  isDragging={diveGateElevationDrag?.shapeId === shape.id}
                  isMobile={isMobile}
                  elevationOverrideRef={diveGateElevationDragValueRef}
                />
              );
            })}

          {!flyMode &&
            !readOnly &&
            shapes.map((shape) => {
              if (!selectedIdSet.has(shape.id) || shape.locked) return null;
              if (!has3dRotateHandle(shape)) {
                return null;
              }
              return (
                <GateRotateHandle3D
                  key={`rotate-${shape.id}`}
                  shape={
                    shape as
                      | GateShape
                      | FlagShape
                      | LadderShape
                      | TowerShape
                      | DiveGateShape
                  }
                  onDragStart={(event) =>
                    handleRotateDragStart(event, shape.id, shape.rotation)
                  }
                  isDragging={rotationDrag?.shapeId === shape.id}
                  isMobile={isMobile}
                  rotationOverrideRef={rotationDragValueRef}
                />
              );
            })}

          {!flyMode &&
            !readOnly &&
            shapes.map((shape) => {
              if (
                !selectedIdSet.has(shape.id) ||
                shape.locked ||
                shape.kind !== "divegate" ||
                !!getDiveGateVisualSpec(shape)
              )
                return null;
              return (
                <DiveGateTiltHandle3D
                  key={`tilt-${shape.id}`}
                  shape={shape}
                  onDragStart={(event) =>
                    handleTiltDragStart(event, shape.id, shape.tilt ?? 0)
                  }
                  isDragging={tiltDrag?.shapeId === shape.id}
                  isMobile={isMobile}
                  tiltOverrideRef={tiltDragValueRef}
                />
              );
            })}

          {!outdoorQuality && (
            <FieldWatermark
              fw={field.width}
              fh={field.height}
              isDark={theme === "dark"}
            />
          )}

          <ScreenshotHelper onReady={handleScreenshotReady} />
          <CameraCapture onCamera={handleCameraCapture} />
          {flyMode ? (
            <Suspense fallback={null}>
              <DroneCamera
                shapes={shapes}
                playing={playing}
                settings={fpvSettings}
                onFinish={finishFlyThrough}
                onUnavailable={unavailableFlyThrough}
              />
            </Suspense>
          ) : null}
          <OrbitCamera
            active={active}
            enabled={!flyMode && !isManipulating}
            field={field}
            frameRef={frameTrackRef}
            isTouchDevice={isMobile}
            mobileLayout={mobileLayout}
            orbitControlsRef={orbitControlsRef}
            savedFrame={savedOrbitFrame}
            shapes={shapes}
          />
        </Canvas>
        {selectedPoint && displayLine && (
          <RaceLinePointMenu
            key={displayLine.id + "-" + index}
            path={displayLine}
            idx={index}
            mobile={mobileLayout}
            railRef={railRef}
            previous={
              elevationDrag?.startZ ??
              displayLine.points[index - 1]?.z ??
              selectedPoint.z ??
              0
            }
          />
        )}

        {!flyMode && (
          <CameraFramingOverlay
            active={active}
            disabled={isManipulating}
            focusItemId={focusItemId}
            onFrame={frameCamera}
          />
        )}
        {!flyMode && <PreviewViewControl />}

        <FlyThroughControlsOverlay
          flyMode={flyMode}
          playing={playing}
          setFlyMode={setFlyMode}
          setPlaying={setPlaying}
        />

        <TrackPreview3DHintOverlays
          flyMode={flyMode}
          hasPath={hasPath}
          hasSelectedDiveGate={hasSelectedTiltableDiveGate}
          hasSelectedRotatable={hasSelectedRotatable}
          isMobile={isMobile}
          readOnly={readOnly}
          selectedPolyline={editableSelectedPolyline}
          onStartFlyThrough={startFlyThrough}
        />

        {devMode && selectedDebugCatalogId && (
          <TextureDebugPopup catalogId={selectedDebugCatalogId} />
        )}
      </div>
    );
  }
);

export default TrackPreview3D;
