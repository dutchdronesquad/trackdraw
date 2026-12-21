import { passageBadges } from "@/lib/canvas/passage-badges";
import {
  attachPassage,
  isPassageTarget,
  previewPassages,
} from "@/lib/track/passages";
import { toast } from "sonner";
import {
  alignDraftPoint,
  finishDraft,
  prepareDraftPreview,
  previewLoop,
} from "@/lib/canvas/race-line-drawing";
import { RaceLineZoom } from "@/components/canvas/renderers/polyline-shape";
import { PassageFeedback } from "./PassageFeedback";
import { fitDraft } from "@/lib/track/flow-fit";
import { WaypointEditor } from "./WaypointEditor";
import { nearestRaceLinePoint } from "@/lib/track/race-line-points";
import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  forwardRef,
} from "react";
import { Stage, Layer, Circle, Line, Group, Rect, Text } from "react-konva";
import type { Vector2d } from "konva/lib/types";
import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import { clamp } from "@/lib/utils";
import {
  mergeClientRects,
  type CursorState,
  type RectLike,
} from "@/lib/canvas/shared";
import { useTrackCanvasInteractions } from "@/components/canvas/editor/useTrackCanvasInteractions";
import { StableFieldContent } from "@/components/canvas/renderers/field-layer";
import { MapReferenceLayer } from "@/components/canvas/renderers/map-reference-layer";
import { getShapeLocalBounds } from "@/components/canvas/renderers/shape-bounds";
import { TrackShapeNode } from "@/components/canvas/renderers/shape-node";
import { useTrackCanvasViewport } from "@/components/canvas/useTrackCanvasViewport";
import { useHistorySession } from "@/hooks/account/useHistorySession";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import {
  useSessionActions,
  useTrackActions,
  useUiActions,
} from "@/store/actions";
import { useEditor } from "@/store/editor";
import { selectDesignShapes, selectShapeRecordMap } from "@/store/selectors";
import {
  formatCompactFieldSize,
  formatMeasurement,
  m2px,
  px2m,
} from "@/lib/track/units";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import {
  buildSnapIndex,
  MOBILE_TAP_MOVE_THRESHOLD_PX,
  getNearbySnapCandidates as getNearbySnapCandidatesFromIndex,
} from "@/lib/canvas/interaction-helpers";
import {
  getMagneticSnapRadiusMeters,
  resolveSnapPosition,
} from "@/lib/canvas/snap";
import {
  getCanvasRotationGuideAngleDeg,
  hasFrontBackOrientation,
  normalizeRotationDegrees,
} from "@/lib/track/orientation";
import type { PolylinePoint, PolylineShape, Shape } from "@/lib/types";
import { distance2D } from "@/lib/track/geometry";
import { findPolylineTarget } from "@/lib/canvas/polyline-targeting";
import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import {
  getShapeGroupId,
  getShapeGroupName,
  selectionHasGroupedShapes,
} from "@/lib/track/shape-groups";
import { CanvasRuler, RULER_SIZE } from "@/components/canvas/CanvasRuler";
import { useTheme } from "@/hooks/useTheme";
import {
  useIsMobile,
  useIsMobileLayout,
  useIsTouchDevice,
} from "@/hooks/use-mobile";
import { useTranslations } from "use-intl";
import {
  getShapeDisplayLabel,
  type Translate,
} from "@/lib/editor/tool-registry";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/AppTooltip";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { RaceLineDrawingBar } from "./RaceLineDrawingBar";
import { getPolylineSmoothPointsPx } from "@/lib/track/polyline-derived";
import {
  shouldCloseDraftLoop,
  getDraftCloseRadius,
} from "@/lib/canvas/interaction-helpers";
import type { ContextMenuData } from "@/components/canvas/editor/CanvasContextMenu";
import { Scan } from "lucide-react";
import { MobileShapeHitTarget } from "@/components/canvas/editor/MobileShapeHitTarget";

const TrackCanvasShortcuts = browserLazy(
  createClientOnlyFn(
    () => import("@/components/canvas/editor/TrackCanvasShortcuts")
  ),
  {}
);

const CanvasContextMenuContent = browserLazy<
  Parameters<
    typeof import("@/components/canvas/editor/CanvasContextMenu").CanvasContextMenuContent
  >[0]
>(
  createClientOnlyFn(() =>
    import("@/components/canvas/editor/CanvasContextMenu").then((mod) => ({
      default: mod.CanvasContextMenuContent,
    }))
  ),
  {}
);

const TrackCanvasEditorOverlays = browserLazy(
  createClientOnlyFn(
    () => import("@/components/canvas/editor/TrackCanvasEditorOverlays")
  ),
  {}
);

export interface TrackCanvasHandle {
  getStage: () => KonvaStage | null;
  fitToWindow: () => void;
  resumePolylineEditing: (shapeId: string) => void;
}

export interface TrackCanvasProps {
  onCursorChange?: (pos: { x: number; y: number } | null) => void;
  onSnapChange?: (active: boolean) => void;
  onMobileMultiSelectStart?: (shapeId: string) => void;
  mobileRulersEnabled?: boolean;
  mobileMultiSelectEnabled?: boolean;
  readOnly?: boolean;
  showObstacleNumbers?: boolean;
  syncSplitView?: boolean;
}

const TrackCanvas = memo(
  forwardRef<TrackCanvasHandle, TrackCanvasProps>(function TrackCanvas(
    {
      onCursorChange,
      onSnapChange,
      onMobileMultiSelectStart,
      mobileRulersEnabled = false,
      mobileMultiSelectEnabled = false,
      readOnly = false,
      showObstacleNumbers = false,
      syncSplitView = false,
    },
    ref
  ) {
    usePerfMetric("render:TrackCanvas");
    const t = useTranslations("shapes") as unknown as Translate;
    const tPass = useTranslations("editor.passage");
    const tDraw = useTranslations("editor.drawingBar");
    const tCanvas = useTranslations("editor.canvasOverlay");
    const { unitSystem } = useMeasurementUnitSystem();
    const design = useEditor((state) => state.track.design);
    const designShapes = useEditor(selectDesignShapes);
    const shapeById = useEditor(selectShapeRecordMap);
    const fieldLabel = formatCompactFieldSize(
      design.field.width,
      design.field.height,
      unitSystem
    );
    const gridLabel = formatMeasurement(design.field.gridStep, unitSystem, {
      precision: 2,
    });
    const selection = useEditor((state) => state.session.selection);
    const {
      setSelection,
      pauseHistory,
      resumeHistory,
      beginInteraction,
      endInteraction,
    } = useSessionActions();
    const {
      updateShape,
      setShapesLocked,
      insertPolylinePoint,
      setPolylinePoints,
      removePolylinePoint,
      addShape,
      addShapes,
      rotateShapes,
      removeShapes,
      duplicateShapes,
      groupSelection,
      joinPolylines,
      closePolyline,
      nudgeShapes,
      ungroupSelection,
      bringForward,
      sendBackward,
    } = useTrackActions();
    const activeTool = useEditor((state) => state.ui.activeTool);
    const activePresetId = useEditor((state) => state.ui.activePresetId);
    const activePlacementElementId = useEditor(
      (state) => state.ui.activePlacementElementId
    );
    const snapEnabled = useEditor((state) => state.ui.snapEnabled);
    const segmentSel = useEditor((state) => state.ui.segmentSelection);
    const vertexSel = useEditor((state) => state.ui.vertexSelection);
    const draftPath = useEditor((state) => state.ui.draftPath);
    const draftForceClosed = useEditor((state) => state.ui.draftForceClosed);
    const draftSourceShapeId = useEditor(
      (state) => state.ui.draftSourceShapeId
    );
    const marqueeRect = useEditor((state) => state.ui.marqueeRect);
    const rotationSession = useEditor((state) => state.ui.rotationSession);
    const liveShapePatches = useEditor((state) => state.ui.liveShapePatches);
    // 2D movements are drawn by Konva during the drag. Apply only the
    // orientation and geometry preview supplied by the 3D tools here.
    const getDisplayShape = useCallback(
      (shape: Shape): Shape => {
        const preview = liveShapePatches[shape.id];
        // Whole-line translations are already drawn by Konva.
        if (
          shape.kind === "polyline" &&
          preview?.kind === "polyline" &&
          (preview.points || preview.leadIn)
        )
          return { ...shape, ...preview };
        if (shape.kind === "polyline")
          return previewPassages(
            shape,
            shapeById,
            liveShapePatches,
            rotationSession
          );
        if (
          preview?.kind === shape.kind &&
          preview.x !== undefined &&
          preview.y !== undefined
        )
          return { ...shape, x: preview.x, y: preview.y };
        const patch = syncSplitView ? preview : undefined;
        const rotation =
          rotationSession?.shapeId === shape.id
            ? rotationSession.previewRotation
            : (patch?.rotation ?? shape.rotation);
        const elevation =
          patch && "elevation" in patch ? patch.elevation : undefined;
        const tilt = patch && "tilt" in patch ? patch.tilt : undefined;
        if (
          rotation === shape.rotation &&
          elevation === undefined &&
          tilt === undefined
        ) {
          return shape;
        }
        return {
          ...shape,
          rotation,
          ...(elevation !== undefined ? { elevation } : {}),
          ...(tilt !== undefined ? { tilt } : {}),
        };
      },
      // Keep the committed shape available separately for gesture calculations.
      [liveShapePatches, rotationSession, syncSplitView, shapeById]
    );
    const groupDragPreview = useEditor((state) => state.ui.groupDragPreview);
    const {
      setActiveTool,
      setActivePresetId,
      setSegmentSelection: setSegmentSel,
      setVertexSelection: setVertexSel,
      setDraftPath,
      setDraftForceClosed,
      setDraftSourceShapeId,
      setMarqueeRect,
      setRotationSession,
      setGroupDragPreview,
      setZoom,
    } = useUiActions();
    const hoveredShapeId = useEditor((state) => state.ui.hoveredShapeId);
    const hoveredWaypoint = useEditor((state) => state.ui.hoveredWaypoint);

    const estimateRotationGuideRadiusPx = useCallback(
      (shape: Shape) => {
        if (shape.kind === "polyline") return 0;
        const bounds = getShapeLocalBounds(shape, design.field.ppm);
        if (!bounds) return 18;
        return Math.hypot(bounds.width, bounds.height) / 2 + 18;
      },
      [design.field.ppm]
    );
    const stageRef = useRef<KonvaStage | null>(null);
    const [stageInstance, setStageInstance] = useState<KonvaStage | null>(null);
    const handleStageRef = useCallback((stage: KonvaStage | null) => {
      stageRef.current = stage;
      setStageInstance(stage);
    }, []);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const shapeRefs = useRef<Record<string, KonvaGroup | null>>({});
    const dragSnapRef = useRef<boolean>(true);
    const lastPinchCenterRef = useRef<{ x: number; y: number } | null>(null);
    const lastPinchDistRef = useRef<number | null>(null);
    const lastTouchPosRef = useRef<{ x: number; y: number } | null>(null);
    const lastTouchStartClientRef = useRef<{ x: number; y: number } | null>(
      null
    );
    const lastTouchStagePointRef = useRef<{ x: number; y: number } | null>(
      null
    );
    const contentDragActiveRef = useRef(false);
    const touchMovedRef = useRef(false);
    const suppressTapRef = useRef(false);
    const mobilePathPointerRef = useRef<{
      clientX: number;
      clientY: number;
      pointerId: number;
    } | null>(null);
    const mobilePathTouchRef = useRef<{
      clientX: number;
      clientY: number;
      identifier: number;
    } | null>(null);
    const touchInteractionModeRef = useRef<
      "none" | "pan" | "content" | "viewportGesture"
    >("none");

    useEffect(() => {
      dragSnapRef.current = snapEnabled;
    }, [snapEnabled]);
    const syncFrameRef = useRef<number | null>(null);
    const rotationSessionRef = useRef(rotationSession);
    const updateShapeRef = useRef(updateShape);
    const rotationEffectSessionKeyRef = useRef<string | null>(null);
    const rotationEffectCleanupRef = useRef<(() => void) | null>(null);
    const {
      startSession: startRotationHistorySession,
      finishSession: finishRotationHistorySession,
      cancelSession: cancelRotationHistorySession,
    } = useHistorySession({
      beginInteraction,
      endInteraction,
      pauseHistory,
      resumeHistory,
    });

    const [cursor, setCursor] = useState<CursorState | null>(null);
    const [snapTarget, setSnapTarget] = useState<{
      x: number;
      y: number;
      id: string;
    } | null>(null);
    const [dragSnapPreview, setDragSnapPreview] = useState<{
      x: number;
      y: number;
    } | null>(null);
    const marqueeOrigin = useRef<Vector2d | null>(null);
    const marqueeAdditive = useRef(false);
    const [selectionFrame, setSelectionFrame] = useState<RectLike | null>(null);
    const [isStageDragging, setIsStageDragging] = useState(false);
    const [viewportSize, setViewportSize] = useState({
      width: 1000,
      height: 700,
    });
    const [stageTransform, setStageTransform] = useState({
      x: 0,
      y: 0,
      scale: 1,
    });
    const [contextMenu, setContextMenu] = useState<ContextMenuData | null>(
      null
    );
    const contextMenuHandledRef = useRef(false);
    const hasManualViewRef = useRef(false);
    const isDark = useTheme() === "dark";
    const drawing = !readOnly && activeTool === "polyline";
    const mobileLayout = useIsMobileLayout();
    const draftSourcePath = useMemo(
      () =>
        draftSourceShapeId
          ? ((shapeById[draftSourceShapeId] as PolylineShape | undefined) ??
            null)
          : null,
      [draftSourceShapeId, shapeById]
    );

    const draftLine = useMemo<PolylineShape>(
      () => ({
        kind: "polyline",
        id: draftSourceShapeId ?? "",
        x: 0,
        y: 0,
        rotation: 0,
        points: fitDraft(draftPath, draftForceClosed, draftSourcePath),
        closed: draftForceClosed,
      }),
      [draftPath, draftForceClosed, draftSourceShapeId, draftSourcePath]
    );
    const obstacleNumberMap = useMemo(() => {
      if (drawing)
        return draftPath.length >= 2
          ? getObstacleNumberMap(design, draftLine)
          : null;
      return showObstacleNumbers ? getObstacleNumberMap(design) : null;
    }, [design, draftLine, draftPath.length, drawing, showObstacleNumbers]);
    const isNarrowViewport = useIsMobile();
    const isMobile = useIsTouchDevice();
    const showRulers = !isNarrowViewport || mobileRulersEnabled;
    const showDesktopCanvasChrome = viewportSize.width >= 1024;
    const selectionRef = useRef(selection);
    const selectionIdSet = useMemo(() => new Set(selection), [selection]);
    const groupDragIdSet = useMemo(
      () => new Set(groupDragPreview?.ids ?? []),
      [groupDragPreview]
    );
    const selectedShapes = useMemo(
      () => selection.map((id) => shapeById[id]),
      [selection, shapeById]
    );
    const hasGroupedSelection = useMemo(
      () => selectionHasGroupedShapes(selectedShapes),
      [selectedShapes]
    );
    const selectedGroupCount = useMemo(() => {
      const groupIds = new Set<string>();
      for (const shape of selectedShapes) {
        if (!shape) continue;
        const groupId = getShapeGroupId(shape);
        if (groupId) {
          groupIds.add(groupId);
        }
      }
      return groupIds.size;
    }, [selectedShapes]);
    const groupedSelectionLabel = useMemo(() => {
      if (!hasGroupedSelection) return null;
      if (selectedGroupCount === 1) {
        const namedShape = selectedShapes.find((shape) => shape !== undefined);
        return namedShape
          ? (getShapeGroupName(namedShape) ?? "Group")
          : "Group";
      }
      return `${selectedGroupCount} groups`;
    }, [hasGroupedSelection, selectedGroupCount, selectedShapes]);
    useEffect(() => {
      selectionRef.current = selection;
    }, [selection]);

    useEffect(() => {
      rotationSessionRef.current = rotationSession;
    }, [rotationSession]);

    useEffect(() => {
      updateShapeRef.current = updateShape;
    }, [updateShape]);

    const effectiveVertexSel = useMemo(
      () =>
        selection.length === 0 || activeTool !== "select" ? null : vertexSel,
      [selection.length, activeTool, vertexSel]
    );
    const effectiveSelectionFrame = useMemo(() => {
      if (!selection.length || !selectionFrame) return null;
      if (!groupDragPreview) return selectionFrame;
      return {
        ...selectionFrame,
        x: selectionFrame.x + groupDragPreview.dx,
        y: selectionFrame.y + groupDragPreview.dy,
      };
    }, [groupDragPreview, selection.length, selectionFrame]);
    const singleSelectedShape = useMemo(
      () => (selection.length === 1 ? (shapeById[selection[0]] ?? null) : null),
      [selection, shapeById]
    );
    const displaySingleSelectedShape = useMemo(
      () => (singleSelectedShape ? getDisplayShape(singleSelectedShape) : null),
      [getDisplayShape, singleSelectedShape]
    );
    const rotationGuide = useMemo(() => {
      if (
        !displaySingleSelectedShape ||
        displaySingleSelectedShape.kind === "polyline" ||
        displaySingleSelectedShape.kind === "cone" ||
        displaySingleSelectedShape.locked
      ) {
        return null;
      }

      const center = {
        x: m2px(displaySingleSelectedShape.x, design.field.ppm),
        y: m2px(displaySingleSelectedShape.y, design.field.ppm),
      };

      return {
        angleDeg: getCanvasRotationGuideAngleDeg(displaySingleSelectedShape),
        center,
        label: `${Math.round(displaySingleSelectedShape.rotation)}°`,
        radius: estimateRotationGuideRadiusPx(displaySingleSelectedShape),
      };
    }, [
      design.field.ppm,
      displaySingleSelectedShape,
      estimateRotationGuideRadiusPx,
    ]);

    const syncTransform = useCallback(() => {
      if (syncFrameRef.current !== null) return;
      syncFrameRef.current = window.requestAnimationFrame(() => {
        syncFrameRef.current = null;
        const s = stageRef.current;
        if (!s) return;
        const nextTransform = { x: s.x(), y: s.y(), scale: s.scaleX() };
        setStageTransform((current) =>
          Math.abs(current.x - nextTransform.x) < 0.001 &&
          Math.abs(current.y - nextTransform.y) < 0.001 &&
          Math.abs(current.scale - nextTransform.scale) < 0.001
            ? current
            : nextTransform
        );
      });
    }, []);

    useEffect(
      () => () => {
        if (syncFrameRef.current !== null) {
          window.cancelAnimationFrame(syncFrameRef.current);
          syncFrameRef.current = null;
        }
        setMarqueeRect(null);
        setGroupDragPreview(null);
        setRotationSession(null);
      },
      [setGroupDragPreview, setMarqueeRect, setRotationSession]
    );

    const widthPx = useMemo(
      () => m2px(design.field.width, design.field.ppm),
      [design.field.width, design.field.ppm]
    );
    const heightPx = useMemo(
      () => m2px(design.field.height, design.field.ppm),
      [design.field.height, design.field.ppm]
    );
    const stepPx = useMemo(
      () => Math.max(1, m2px(design.field.gridStep, design.field.ppm)),
      [design.field.gridStep, design.field.ppm]
    );
    const magneticSnapRadiusPx = useMemo(
      () => Math.min(18, Math.max(10, stepPx * 0.35)),
      [stepPx]
    );

    const waypointSnapRadiusMeters = useMemo(
      () => getMagneticSnapRadiusMeters(design.field.gridStep),
      [design.field.gridStep]
    );
    const waypointSnapCellSize = useMemo(
      () => Math.max(waypointSnapRadiusMeters * 2, design.field.gridStep * 4),
      [waypointSnapRadiusMeters, design.field.gridStep]
    );
    const waypointSnapIndex = useMemo(
      () => buildSnapIndex(designShapes, waypointSnapCellSize),
      [designShapes, waypointSnapCellSize]
    );
    const routeSnapCandidates = useMemo(
      () =>
        designShapes.filter(
          (shape): shape is PolylineShape =>
            shape.kind === "polyline" && shape.points.length >= 2
        ),
      [designShapes]
    );
    const getWaypointSnapCandidates = useCallback(
      (meters: { x: number; y: number }) =>
        getNearbySnapCandidatesFromIndex(
          waypointSnapIndex,
          waypointSnapCellSize,
          meters
        ),
      [waypointSnapCellSize, waypointSnapIndex]
    );

    const resolveCanvasSnapPosition = useCallback(
      (
        posPx: Vector2d,
        options: {
          excludeIds?: Iterable<string>;
          snapToAxisAlignment?: boolean;
          snapToGrid?: boolean;
          magneticRadiusMeters?: number;
          snapToRouteLines?: boolean;
          snapToRouteWaypoints?: boolean;
          snapToShapes?: boolean;
        } = {}
      ) => {
        const posMeters = {
          x: px2m(posPx.x, design.field.ppm),
          y: px2m(posPx.y, design.field.ppm),
        };
        const resolvedMeters = resolveSnapPosition({
          pos: posMeters,
          snapToGrid: options.snapToGrid ?? true,
          snapToShapes: options.snapToShapes ?? true,
          snapToAxisAlignment: options.snapToAxisAlignment,
          gridStep: design.field.gridStep,
          magneticRadiusMeters:
            options.magneticRadiusMeters ?? waypointSnapRadiusMeters,
          candidates: getWaypointSnapCandidates(posMeters),
          routeCandidates: routeSnapCandidates,
          snapToRouteLines: options.snapToRouteLines,
          snapToRouteWaypoints: options.snapToRouteWaypoints,
          excludeIds: options.excludeIds,
        });

        return {
          x: m2px(resolvedMeters.x, design.field.ppm),
          y: m2px(resolvedMeters.y, design.field.ppm),
        };
      },
      [
        design.field.gridStep,
        design.field.ppm,
        getWaypointSnapCandidates,
        routeSnapCandidates,
        waypointSnapRadiusMeters,
      ]
    );

    const clampShapeDragPosition = useCallback(
      (pos: Vector2d): Vector2d => ({
        x: clamp(pos.x, -widthPx * 2, widthPx * 3),
        y: clamp(pos.y, -heightPx * 2, heightPx * 3),
      }),
      [heightPx, widthPx]
    );

    const clampWaypointDragPosition = useCallback(
      (pos: Vector2d): Vector2d => ({
        x: clamp(pos.x, 0, widthPx),
        y: clamp(pos.y, 0, heightPx),
      }),
      [heightPx, widthPx]
    );

    // Generous bounds — shapes can be placed well outside the field on the infinite canvas
    const resolveShapeDragPosition = useCallback(
      (
        pos: Vector2d,
        snapEnabled: boolean,
        draggedShapeId: string
      ): Vector2d => {
        const bounded = clampShapeDragPosition(pos);
        if (!snapEnabled) return bounded;

        return resolveCanvasSnapPosition(bounded, {
          excludeIds: [draggedShapeId],
          snapToAxisAlignment: false,
        });
      },
      [clampShapeDragPosition, resolveCanvasSnapPosition]
    );

    const resolveGroupDragPosition = useCallback(
      (
        pos: Vector2d,
        frame: RectLike,
        snapEnabled: boolean,
        excludeIds: Iterable<string>
      ) => {
        const bounded = clampShapeDragPosition(pos);
        const center = {
          x: bounded.x + frame.width / 2,
          y: bounded.y + frame.height / 2,
        };

        if (!snapEnabled) {
          return {
            dragPosition: bounded,
            finalPosition: bounded,
            snapPoint: center,
            snapped: false,
          };
        }

        const snappedCenter = resolveCanvasSnapPosition(center, {
          excludeIds,
        });

        return {
          dragPosition: bounded,
          finalPosition: {
            x: snappedCenter.x - frame.width / 2,
            y: snappedCenter.y - frame.height / 2,
          },
          snapPoint: snappedCenter,
          snapped:
            Math.abs(center.x - snappedCenter.x) > 0.5 ||
            Math.abs(center.y - snappedCenter.y) > 0.5,
        };
      },
      [clampShapeDragPosition, resolveCanvasSnapPosition]
    );

    const resolveWaypointDragPosition = useCallback(
      (
        pos: Vector2d,
        snapEnabled: boolean,
        sourcePathId?: string
      ): Vector2d => {
        const bounded = clampWaypointDragPosition(pos);
        if (!snapEnabled) return bounded;
        const desktopWaypointSnapRadius = Math.min(
          waypointSnapRadiusMeters,
          Math.max(design.field.gridStep * 0.35, 0.15)
        );
        return resolveCanvasSnapPosition(bounded, {
          excludeIds: sourcePathId ? [sourcePathId] : undefined,
          magneticRadiusMeters: isMobile
            ? waypointSnapRadiusMeters
            : desktopWaypointSnapRadius,
          snapToRouteLines: false,
          snapToRouteWaypoints: isMobile,
        });
      },
      [
        clampWaypointDragPosition,
        design.field.gridStep,
        isMobile,
        resolveCanvasSnapPosition,
        waypointSnapRadiusMeters,
      ]
    );

    const dragBound = useCallback(
      (pos: Vector2d): Vector2d => clampShapeDragPosition(pos),
      [clampShapeDragPosition]
    );

    const applyGroupDragDelta = useCallback(
      (ids: string[], dxPx: number, dyPx: number) => {
        if (Math.abs(dxPx) < 0.5 && Math.abs(dyPx) < 0.5) return;
        const dxMeters = dxPx / design.field.ppm;
        const dyMeters = dyPx / design.field.ppm;
        nudgeShapes(ids, dxMeters, dyMeters);
      },
      [design.field.ppm, nudgeShapes]
    );

    const selectOnlyShape = useCallback(
      (shapeId: string) => {
        setSelection([shapeId]);
      },
      [setSelection]
    );

    const toggleShapeSelection = useCallback(
      (shapeId: string) => {
        const current = new Set(selectionRef.current);
        if (current.has(shapeId)) current.delete(shapeId);
        else current.add(shapeId);
        setSelection(Array.from(current));
      },
      [setSelection]
    );

    const openContextMenuForSelection = useCallback(
      (
        ids: string[],
        clickedShape?: Shape,
        options?: { segmentIndex?: number | null }
      ) => {
        if (activeTool !== "select" || readOnly || ids.length === 0) {
          return false;
        }

        const nextSelection =
          clickedShape && !ids.includes(clickedShape.id)
            ? [clickedShape.id]
            : ids;

        if (
          nextSelection.length !== selectionRef.current.length ||
          nextSelection.some((id, index) => selectionRef.current[index] !== id)
        ) {
          setSelection(nextSelection);
        }

        const primaryShape =
          (clickedShape && nextSelection.includes(clickedShape.id)
            ? clickedShape
            : shapeById[nextSelection[0]]) ?? null;

        const rotatableIds = nextSelection.filter((id) => {
          const shape = shapeById[id];
          return (
            shape &&
            shape.kind !== "polyline" &&
            shape.kind !== "cone" &&
            !shape.locked
          );
        });
        const selectedShapes = nextSelection.map((id) => shapeById[id]);
        const selectedHasLockedShapes = selectedShapes.some((shape) =>
          Boolean(shape?.locked)
        );
        const selectedGroupIds = Array.from(
          new Set(
            selectedShapes
              .map((shape) => (shape ? getShapeGroupId(shape) : null))
              .filter((value): value is string => Boolean(value))
          )
        );
        const groupLabel =
          selectedGroupIds.length === 1
            ? (() => {
                const namedShape = selectedShapes.find((shape) => {
                  if (!shape) return false;
                  return getShapeGroupId(shape) === selectedGroupIds[0];
                });
                const groupName = namedShape
                  ? getShapeGroupName(namedShape)
                  : null;
                return groupName ? `Group: ${groupName}` : "Grouped selection";
              })()
            : null;
        setContextMenu({
          addWaypointSegmentIndex:
            nextSelection.length === 1 &&
            primaryShape?.kind === "polyline" &&
            (options?.segmentIndex ?? null) !== null
              ? (options?.segmentIndex ?? null)
              : segmentSel?.shapeId === primaryShape.id
                ? segmentSel.segmentIndex
                : null,
          canGroup:
            nextSelection.length > 1 &&
            !selectionHasGroupedShapes(selectedShapes),
          closablePolylineId:
            nextSelection.length === 1 &&
            primaryShape?.kind === "polyline" &&
            !primaryShape.locked &&
            !primaryShape.closed &&
            primaryShape.points.length >= 3
              ? primaryShape.id
              : null,
          deleteWaypointIndex:
            nextSelection.length === 1 &&
            primaryShape?.kind === "polyline" &&
            effectiveVertexSel?.shapeId === primaryShape.id
              ? effectiveVertexSel.idx
              : null,
          editablePolylineId:
            nextSelection.length === 1 &&
            primaryShape?.kind === "polyline" &&
            !primaryShape.locked
              ? primaryShape.id
              : null,
          groupLabel,
          hasGroupedShapes: selectionHasGroupedShapes(selectedShapes),
          hasLockedShapes: selectedHasLockedShapes,
          ids: nextSelection,
          joinablePolylineIds: nextSelection.filter((id) => {
            const shape = shapeById[id];
            return shape?.kind === "polyline" && !shape.closed && !shape.locked;
          }),
          label:
            nextSelection.length > 1
              ? t("canvas.selectionCount", { count: nextSelection.length })
              : primaryShape
                ? getShapeDisplayLabel(primaryShape, t)
                : t("canvas.selectionFallback"),
          locked: nextSelection.every((id) => {
            const shape = shapeById[id];
            return Boolean(shape?.locked);
          }),
          rotatableIds,
        });
        contextMenuHandledRef.current = true;
        return true;
      },
      [
        activeTool,
        effectiveVertexSel,
        readOnly,
        segmentSel,
        setContextMenu,
        setSelection,
        shapeById,
        t,
      ]
    );

    const openShapeContextMenu = useCallback(
      (clickedShape: Shape, options?: { segmentIndex?: number | null }) => {
        const currentSelection = selectionRef.current;
        const ids = currentSelection.includes(clickedShape.id)
          ? currentSelection
          : [clickedShape.id];
        openContextMenuForSelection(ids, clickedShape, options);
      },
      [openContextMenuForSelection]
    );

    const selectPolylineSegmentAtPointer = useCallback(
      (
        pointer: Vector2d,
        options: {
          maxDistanceScreenPx: number;
          shapeIds?: string[];
        }
      ) => {
        const shapes = options.shapeIds
          ? options.shapeIds
              .map((id) => shapeById[id])
              .filter((shape): shape is Shape => Boolean(shape))
          : designShapes;
        const hit = findPolylineTarget({
          designPpm: design.field.ppm,
          maxDistancePx:
            options.maxDistanceScreenPx / Math.max(stageTransform.scale, 0.1),
          pointer,
          shapes,
        });

        if (!hit) return false;

        if (
          selectionRef.current.length !== 1 ||
          selectionRef.current[0] !== hit.shape.id
        ) {
          setSelection([hit.shape.id]);
        }
        setSegmentSel({
          shapeId: hit.shape.id,
          segmentIndex: hit.segmentIndex,
          point: {
            x: px2m(hit.pointPx.x, design.field.ppm),
            y: px2m(hit.pointPx.y, design.field.ppm),
          },
        });
        setVertexSel(null);
        return true;
      },
      [
        design.field.ppm,
        designShapes,
        setSegmentSel,
        setSelection,
        setVertexSel,
        shapeById,
        stageTransform.scale,
      ]
    );

    const handleMobileSelectedPathSegmentTap = useCallback(
      (pointer: Vector2d) => {
        const selectedPathIds = selectionRef.current.filter((id) => {
          const shape = shapeById[id];
          return shape?.kind === "polyline" && !shape.locked;
        });

        if (selectedPathIds.length !== 1) return false;

        // The canvas capture handlers run before Konva's tap. Preserve a
        // waypoint or the parked insertion control picked on touchstart.
        if (
          touchMovedRef.current ||
          touchInteractionModeRef.current === "viewportGesture"
        )
          return false;
        const parked = useEditor.getState().ui.segmentSelection;
        if (
          parked?.shapeId === selectedPathIds[0] &&
          Math.hypot(
            parked.point.x * design.field.ppm - pointer.x,
            parked.point.y * design.field.ppm - pointer.y
          ) *
            stageTransform.scale <=
            22
        )
          return false;
        const current = useEditor.getState();
        const vertex = current.ui.vertexSelection;
        const path = current.track.design.shapeById[selectedPathIds[0]];
        if (path?.kind === "polyline" && vertex?.shapeId === path.id) {
          const point = path.points[vertex.idx];
          if (point?.passage) {
            const badge = passageBadges(path.points, true).get(vertex.idx);
            if (
              badge &&
              Math.hypot(
                (point.x * design.field.ppm - pointer.x) *
                  stageTransform.scale +
                  badge.dx,
                (point.y * design.field.ppm - pointer.y) *
                  stageTransform.scale +
                  badge.dy
              ) <= 22
            )
              return false;
          }
          if (
            point &&
            Math.hypot(
              point.x * design.field.ppm - pointer.x,
              point.y * design.field.ppm - pointer.y
            ) *
              stageTransform.scale <=
              24
          )
            return false;
        }
        return selectPolylineSegmentAtPointer(pointer, {
          maxDistanceScreenPx: 22,
          shapeIds: selectedPathIds,
        });
      },
      [
        selectPolylineSegmentAtPointer,
        shapeById,
        design.field.ppm,
        stageTransform.scale,
      ]
    );

    const getStagePointFromClient = useCallback((client: Vector2d) => {
      const stage = stageRef.current;
      if (!stage) return null;

      const stageBox = stage.container().getBoundingClientRect();
      const scaleX = stage.scaleX() || 1;
      const scaleY = stage.scaleY() || 1;
      return {
        x: (client.x - stageBox.left - stage.x()) / scaleX,
        y: (client.y - stageBox.top - stage.y()) / scaleY,
      };
    }, []);

    const isStageDomTarget = useCallback((target: EventTarget | null) => {
      return (
        target instanceof Node &&
        (stageRef.current?.container().contains(target) ?? false)
      );
    }, []);

    const handleCanvasPointerDown = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        if (!isMobile || readOnly || activeTool !== "select") return;
        if (event.pointerType !== "touch" && event.pointerType !== "pen")
          return;
        if (!isStageDomTarget(event.target)) return;

        mobilePathPointerRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
          pointerId: event.pointerId,
        };
      },
      [activeTool, isMobile, isStageDomTarget, readOnly]
    );

    const clearMobilePathPointer = useCallback(() => {
      mobilePathPointerRef.current = null;
      mobilePathTouchRef.current = null;
    }, []);

    const finishMobilePathRetarget = useCallback(
      (pointer: Vector2d) => {
        if (!handleMobileSelectedPathSegmentTap(pointer)) return false;
        suppressTapRef.current = true;
        touchMovedRef.current = false;
        lastTouchStagePointRef.current = null;
        touchInteractionModeRef.current = "none";
        return true;
      },
      [handleMobileSelectedPathSegmentTap]
    );

    const handleCanvasPointerUp = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        const start = mobilePathPointerRef.current;
        mobilePathPointerRef.current = null;
        if (!start || start.pointerId !== event.pointerId) return;
        if (!isMobile || readOnly || activeTool !== "select") return;
        if (event.pointerType !== "touch" && event.pointerType !== "pen")
          return;
        if (!isStageDomTarget(event.target)) return;

        const movedPx = Math.hypot(
          event.clientX - start.clientX,
          event.clientY - start.clientY
        );
        if (movedPx > MOBILE_TAP_MOVE_THRESHOLD_PX) return;

        const pointer = getStagePointFromClient({
          x: event.clientX,
          y: event.clientY,
        });
        if (!pointer) return;

        if (finishMobilePathRetarget(pointer)) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      [
        activeTool,
        finishMobilePathRetarget,
        getStagePointFromClient,
        isMobile,
        isStageDomTarget,
        readOnly,
      ]
    );

    const handleCanvasTouchStartCapture = useCallback(
      (event: React.TouchEvent<HTMLDivElement>) => {
        mobilePathTouchRef.current = null;
        if (!isMobile || readOnly || activeTool !== "select") return;
        if (event.touches.length !== 1) {
          mobilePathPointerRef.current = null;
          return;
        }
        if (!isStageDomTarget(event.target)) return;

        const touch = event.touches[0];
        mobilePathTouchRef.current = {
          clientX: touch.clientX,
          clientY: touch.clientY,
          identifier: touch.identifier,
        };
      },
      [activeTool, isMobile, isStageDomTarget, readOnly]
    );

    const handleCanvasTouchEndCapture = useCallback(
      (event: React.TouchEvent<HTMLDivElement>) => {
        const start = mobilePathTouchRef.current;
        if (!start) return;
        const touch = Array.from(event.changedTouches).find(
          (candidate) => candidate.identifier === start.identifier
        );
        if (!touch) return;
        mobilePathTouchRef.current = null;
        if (!isMobile || readOnly || activeTool !== "select") return;
        if (!isStageDomTarget(event.target)) return;

        const movedPx = Math.hypot(
          touch.clientX - start.clientX,
          touch.clientY - start.clientY
        );
        if (movedPx > MOBILE_TAP_MOVE_THRESHOLD_PX) return;

        const pointer = getStagePointFromClient({
          x: touch.clientX,
          y: touch.clientY,
        });
        if (!pointer) return;

        if (finishMobilePathRetarget(pointer)) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      [
        activeTool,
        finishMobilePathRetarget,
        getStagePointFromClient,
        isMobile,
        isStageDomTarget,
        readOnly,
      ]
    );

    const handleCanvasContextMenu = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        if (contextMenuHandledRef.current) {
          contextMenuHandledRef.current = false;
          return;
        }

        if (!(event.target instanceof HTMLCanvasElement)) return;
        if (activeTool !== "select" || readOnly) return;

        const stage = stageRef.current;
        if (!stage) return;

        const pointer = getStagePointFromClient({
          x: event.clientX,
          y: event.clientY,
        });
        if (!pointer) return;
        const maxDistancePx = 28 / Math.max(stageTransform.scale, 0.1);
        const hit = findPolylineTarget({
          designPpm: design.field.ppm,
          maxDistancePx,
          pointer,
          shapes: designShapes,
        });

        if (!hit) return;

        setSegmentSel({
          shapeId: hit.shape.id,
          segmentIndex: hit.segmentIndex,
          point: {
            x: px2m(hit.pointPx.x, design.field.ppm),
            y: px2m(hit.pointPx.y, design.field.ppm),
          },
        });
        setVertexSel(null);
        openContextMenuForSelection([hit.shape.id], hit.shape, {
          segmentIndex: hit.segmentIndex,
        });
        contextMenuHandledRef.current = false;
      },
      [
        activeTool,
        design.field.ppm,
        designShapes,
        getStagePointFromClient,
        openContextMenuForSelection,
        readOnly,
        setSegmentSel,
        setVertexSel,
        stageTransform.scale,
      ]
    );

    const addWaypointToSelectedSegment = useCallback(
      (shapeId: string, segmentIndex: number) => {
        const shape = shapeById[shapeId];
        if (!shape || shape.kind !== "polyline") return;
        const start = shape.points[segmentIndex];
        const nextIndex =
          segmentIndex === shape.points.length - 1 ? 0 : segmentIndex + 1;
        const end = shape.points[nextIndex];
        if (!start || !end) return;
        const insertIndex =
          shape.closed && segmentIndex === shape.points.length - 1
            ? shape.points.length
            : segmentIndex + 1;
        const insertPoint =
          segmentSel?.shapeId === shape.id &&
          segmentSel.segmentIndex === segmentIndex
            ? (nearestRaceLinePoint(shape, segmentSel.point, segmentIndex)
                ?.point ?? segmentSel.point)
            : {
                x: +((start.x + end.x) / 2).toFixed(2),
                y: +((start.y + end.y) / 2).toFixed(2),
                z: +(((start.z ?? 0) + (end.z ?? 0)) / 2).toFixed(2),
              };
        insertPolylinePoint(shape.id, insertIndex, {
          ...insertPoint,
        });
        setSegmentSel(null);
        setVertexSel({ shapeId: shape.id, idx: insertIndex });
      },
      [insertPolylinePoint, segmentSel, setSegmentSel, setVertexSel, shapeById]
    );

    const deleteSelectedWaypoint = useCallback(
      (shapeId: string, waypointIndex: number) => {
        removePolylinePoint(shapeId, waypointIndex);
        setVertexSel(null);
      },
      [removePolylinePoint, setVertexSel]
    );

    const fitFieldToViewport = useCallback(() => {
      const stage = stageRef.current;
      if (!stage || viewportSize.width <= 0 || viewportSize.height <= 0) return;
      const scaleX = viewportSize.width / widthPx;
      const scaleY = viewportSize.height / heightPx;
      const scale = Math.min(scaleX, scaleY) * 0.8; // leave room around field on infinite canvas
      const newX = (viewportSize.width - widthPx * scale) / 2;
      const newY = (viewportSize.height - heightPx * scale) / 2;
      stage.scale({ x: scale, y: scale });
      stage.position({ x: newX, y: newY });
      setZoom(scale);
      syncTransform();
    }, [
      heightPx,
      setZoom,
      syncTransform,
      viewportSize.height,
      viewportSize.width,
      widthPx,
    ]);

    const setManualView = useCallback((value: boolean) => {
      hasManualViewRef.current = value;
    }, []);

    const finalizePath = useCallback(
      (closed = false) => {
        if (draftPath.length < 2) {
          setDraftPath([]);
          setDraftForceClosed(false);
          setDraftSourceShapeId(null);
          return;
        }
        const nextClosed = closed && draftPath.length >= 3;
        const finished = finishDraft(draftPath, nextClosed);
        if (finished !== draftPath) toast.info(tDraw("endpoint"));
        const points: PolylinePoint[] = (
          nextClosed === draftForceClosed && finished === draftPath
            ? draftLine.points
            : fitDraft(finished, nextClosed, draftSourcePath)
        ).map((p) => ({ ...p, z: p.z ?? 0 }));
        const sourcePath = draftSourcePath;
        const id =
          sourcePath?.id ??
          addShape({
            kind: "polyline",
            x: 0,
            y: 0,
            rotation: 0,
            points,
            closed: nextClosed,
            strokeWidth: DEFAULT_POLYLINE_STROKE_WIDTH,
            showArrows: true,
            arrowSpacing: 15,
            smooth: true,
            color: "#3b82f6",
          });
        if (sourcePath) {
          updateShape(sourcePath.id, {
            points,
            closed: nextClosed,
          });
        }
        setSelection([id]);
        setVertexSel(null);
        setDraftPath([]);
        setDraftForceClosed(false);
        setDraftSourceShapeId(null);
        setActiveTool("select");
      },
      [
        addShape,
        draftLine.points,
        tDraw,
        draftForceClosed,
        draftPath,
        draftSourcePath,
        setActiveTool,
        setDraftForceClosed,
        setDraftPath,
        setDraftSourceShapeId,
        setSelection,
        setVertexSel,
        updateShape,
      ]
    );

    const cancelDraftPath = useCallback(() => {
      setDraftPath([]);
      setDraftForceClosed(false);
      if (draftSourcePath) {
        setSelection([draftSourcePath.id]);
      }
      setActiveTool("select");
      setDraftSourceShapeId(null);
    }, [
      draftSourcePath,
      setActiveTool,
      setDraftForceClosed,
      setDraftPath,
      setDraftSourceShapeId,
      setSelection,
    ]);

    useTrackCanvasViewport({
      containerRef,
      contentDragActiveRef,
      fitFieldToViewport,
      hasManualViewRef,
      setManualView,
      setViewportSize,
      stageRef,
      stageInstance,
      syncTransform,
    });

    const {
      radiusPreview,
      bypass,
      clearPress,
      onMouseDown,
      onMouseLeave,
      onMouseMove,
      onMouseUp,
      onTap,
      onStageDragEnd,
      onStageDragMove,
      onStageDragStart,
      onTouchEnd,
      onTouchMove,
      onTouchStart,
      onWheel,
      snapRadiusMeters,
    } = useTrackCanvasInteractions({
      activeTool,
      activePresetId,
      activePlacementElementId,
      addShape,
      addShapes,
      contentDragActiveRef,
      designField: design.field,
      designShapes,
      disableTouchGestures: rotationSession !== null,
      draftPath,
      finalizePath,
      isMobile,
      lastPinchCenterRef,
      lastPinchDistRef,
      lastTouchPosRef,
      lastTouchStartClientRef,
      lastTouchStagePointRef,
      marqueeAdditiveRef: marqueeAdditive,
      marqueeOriginRef: marqueeOrigin,
      marqueeRect,
      onCursorChange,
      onMobileSelectedPathSegmentTap: handleMobileSelectedPathSegmentTap,
      onSnapChange,
      mobileMultiSelectEnabled,
      readOnly,
      snapEnabled,
      selection,
      setActiveTool,
      setActivePresetId,
      setCursor,
      setDraftPath,
      setIsStageDragging,
      setManualView,
      setMarqueeRect,
      setSelection,
      setSnapTarget,
      setZoom,
      setDraftForceClosed,
      shapeRefs,
      snapTarget,
      stageRef,
      stepPx,
      suppressTapRef,
      syncTransform,
      touchMovedRef,
      touchInteractionModeRef,
    });

    useLayoutEffect(() => {
      const stage = stageRef.current;
      if (!stage || !selection.length) return;
      const rects: RectLike[] = selection
        .map((id) => shapeRefs.current[id])
        .filter((node): node is KonvaGroup => Boolean(node))
        .map((node) => node.getClientRect({ relativeTo: stage }));
      setSelectionFrame(mergeClientRects(rects));
      // Use selectedShapes (not designShapes) so unrelated shape changes do not
      // trigger an unnecessary bounding-box measurement pass.
    }, [selection, selectedShapes]);

    // ── Infinite grid ────────────────────────────────────────────
    const grid = useMemo(() => {
      const elements: React.JSX.Element[] = [];

      const padX = Math.max(widthPx * 2, 1400);
      const padY = Math.max(heightPx * 2, 1400);
      const gx0 = -padX,
        gy0 = -padY;
      const gx1 = widthPx + padX,
        gy1 = heightPx + padY;

      const coarseStepPx = m2px(5, design.field.ppm);
      const coarseEvery = Math.max(1, Math.round(coarseStepPx / stepPx));
      const majorEvery = coarseEvery * 2;

      const pmod = (n: number, m: number) => ((Math.round(n) % m) + m) % m;

      const maxLines = 320;
      const skipX = Math.max(
        1,
        Math.ceil(Math.ceil((gx1 - gx0) / stepPx) / maxLines)
      );
      const skipY = Math.max(
        1,
        Math.ceil(Math.ceil((gy1 - gy0) / stepPx) / maxLines)
      );
      const effStepX = stepPx * skipX;
      const effStepY = stepPx * skipY;

      // Theme-aware line styles — rulers handle labels so no text needed here
      const stroke = isDark
        ? { major: "#365a80", coarse: "#2a4060", minor: "#1e2f42" }
        : { major: "#6890b0", coarse: "#98b4cc", minor: "#bdd0e0" };
      const width = { major: 1.4, coarse: 1, minor: 0.6 };
      const outOp = isDark ? 0.2 : 0.28;

      const lineStyle = (
        isMajor: boolean,
        isCoarse: boolean,
        inside: boolean
      ) => ({
        stroke: isMajor
          ? stroke.major
          : isCoarse
            ? stroke.coarse
            : stroke.minor,
        strokeWidth: isMajor
          ? width.major
          : isCoarse
            ? width.coarse
            : width.minor,
        opacity: inside ? 1 : outOp,
      });

      const startX = Math.floor(gx0 / effStepX) * effStepX;
      for (let x = startX; x <= gx1; x += effStepX) {
        const idx = Math.round(x / stepPx);
        const isMajor = pmod(idx, majorEvery) === 0;
        const isCoarse = !isMajor && pmod(idx, coarseEvery) === 0;
        const inside = x >= 0 && x <= widthPx;
        const s = lineStyle(isMajor, isCoarse, inside);
        elements.push(
          <Line
            key={`vx-${x.toFixed(1)}`}
            points={[x, gy0, x, gy1]}
            {...s}
            listening={false}
          />
        );
      }

      const startY = Math.floor(gy0 / effStepY) * effStepY;
      for (let y = startY; y <= gy1; y += effStepY) {
        const idx = Math.round(y / stepPx);
        const isMajor = pmod(idx, majorEvery) === 0;
        const isCoarse = !isMajor && pmod(idx, coarseEvery) === 0;
        const inside = y >= 0 && y <= heightPx;
        const s = lineStyle(isMajor, isCoarse, inside);
        elements.push(
          <Line
            key={`hz-${y.toFixed(1)}`}
            points={[gx0, y, gx1, y]}
            {...s}
            listening={false}
          />
        );
      }

      return elements;
    }, [design.field.ppm, heightPx, isDark, stepPx, widthPx]);

    const draftPointsPx = useMemo(() => {
      if (!draftPath.length) return [];
      return draftPath.flatMap((p) => [
        m2px(p.x, design.field.ppm),
        m2px(p.y, design.field.ppm),
      ]);
    }, [design.field.ppm, draftPath]);

    const snapObstacle =
      drawing &&
      cursor &&
      snapEnabled &&
      !bypass &&
      !radiusPreview &&
      snapTarget
        ? shapeById[snapTarget.id]
        : undefined;
    const pass =
      isPassageTarget(snapObstacle) && cursor
        ? attachPassage(
            { ...cursor.rawMeters, z: draftPath.at(-1)?.z ?? 0 },
            snapObstacle,
            draftPath.at(-1)
          )
        : null;
    const candidate = pass
      ? { ...pass, alignX: false, alignY: false }
      : drawing && cursor && !radiusPreview
        ? alignDraftPoint(
            cursor.rawMeters,
            bypass ? cursor.rawMeters : (snapTarget ?? cursor.snappedMeters),
            draftPath.at(-1),
            design.field.ppm * stageTransform.scale,
            !bypass && snapEnabled && !snapTarget
          )
        : null;
    const draftCloseTarget = shouldCloseDraftLoop({
      draftPath,
      meters: candidate,
      closeLoopRadiusMeters: getDraftCloseRadius(design.field.gridStep),
    })
      ? draftPath[0]
      : null;
    const end = draftCloseTarget ?? candidate;
    const last = draftPath.at(-1);
    const segmentLength = end && last ? distance2D(last, end) : 0;
    const measureLeg = (value: number) =>
      formatMeasurement(value, unitSystem, { precision: 1 });
    const atLast = last && end && draftPath.length >= 2 && segmentLength < 0.15;
    const ppm = design.field.ppm;
    // Mouse down already placed the point. Touch commits on release.
    const previewEnd = radiusPreview?.touch
      ? radiusPreview.point
      : !atLast && segmentLength > 0.001
        ? end
        : null;
    const preview = useDraftPreview(
      drawing,
      draftPath,
      draftLine.points,
      draftSourcePath,
      ppm,
      !!draftCloseTarget,
      previewEnd?.x,
      previewEnd?.y,
      pass
    );
    const ghost = radiusPreview
      ? {
          x: radiusPreview.point.x * ppm,
          y: radiusPreview.point.y * ppm,
          radius: radiusPreview.radius * ppm,
          touch: radiusPreview.touch,
          grip: {
            x: radiusPreview.grip.x * ppm,
            y: radiusPreview.grip.y * ppm,
          },
          label: tDraw("radius", { value: measureLeg(radiusPreview.radius) }),
        }
      : end && last && (preview || atLast)
        ? {
            x: m2px(atLast ? last.x : end.x, ppm),
            y: m2px(atLast ? last.y : end.y, ppm),
            aligned:
              !!(candidate?.alignX || candidate?.alignY) &&
              !draftCloseTarget &&
              !atLast,
            finish: !!atLast,
            label: draftCloseTarget
              ? tDraw("close")
              : atLast
                ? tDraw("finish")
                : pass && snapObstacle
                  ? tPass("place", {
                      name: getShapeDisplayLabel(snapObstacle, t),
                    })
                  : measureLeg(segmentLength),
            heightLabel:
              draftCloseTarget || atLast
                ? undefined
                : tDraw("height", { height: measureLeg(last.z ?? 0) }),
          }
        : null;
    const draftPreviewSmoothPx =
      preview?.prefix ??
      (drawing ? getPolylineSmoothPointsPx(draftLine, ppm) : []);

    const undoDraftPoint = useCallback(() => {
      setDraftForceClosed(false);
      setDraftPath((previous) => previous.slice(0, -1));
    }, [setDraftForceClosed, setDraftPath]);

    useImperativeHandle(ref, () => ({
      getStage: () => stageRef.current,
      fitToWindow: () => {
        setManualView(false);
        fitFieldToViewport();
      },
      resumePolylineEditing: (shapeId: string) => {
        const shape = shapeById[shapeId];
        if (!shape || shape.kind !== "polyline") return;
        setDraftSourceShapeId(shape.id);
        setDraftForceClosed(Boolean(shape.closed));
        setDraftPath(
          shape.points.map((point) => ({ ...point, z: point.z ?? 0 }))
        );
        setSelection([]);
        setVertexSel(null);
        setActiveTool("polyline");
      },
    }));

    const cursorStyle = useMemo(() => {
      if (isStageDragging) return "grabbing";
      if (activeTool === "grab") return "grab";
      if (activeTool !== "select") return "crosshair";
      if (marqueeRect) return "crosshair";
      return "default";
    }, [activeTool, isStageDragging, marqueeRect]);

    const hoverCell = useMemo(() => {
      if (!cursor || activeTool !== "select") return null;
      return {
        x: Math.floor(cursor.rawPx.x / stepPx) * stepPx,
        y: Math.floor(cursor.rawPx.y / stepPx) * stepPx,
      };
    }, [cursor, stepPx, activeTool]);

    const rotationSessionKey = rotationSession
      ? `${rotationSession.shapeId}:${rotationSession.startAngle}:${rotationSession.startRotation}`
      : null;

    useEffect(() => {
      const session = rotationSessionRef.current;
      const sessionKey = rotationSessionKey;

      if (rotationEffectSessionKeyRef.current === sessionKey) return;

      rotationEffectCleanupRef.current?.();
      rotationEffectCleanupRef.current = null;
      rotationEffectSessionKeyRef.current = sessionKey;

      if (!session) return;

      const stage = stageRef.current;
      if (!stage) return;
      const container = stage.container();
      let finished = false;
      container.style.cursor = "grabbing";

      const updateRotationFromEvent = (event: MouseEvent | TouchEvent) => {
        const activeSession = rotationSessionRef.current;
        if (!activeSession) return;

        stage.setPointersPositions(event);
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        const currentAngle =
          (Math.atan2(
            pointer.y - activeSession.center.y,
            pointer.x - activeSession.center.x
          ) *
            180) /
          Math.PI;
        const nextRotation =
          (((activeSession.startRotation +
            currentAngle -
            activeSession.startAngle +
            90) %
            360) +
            360) %
          360;
        const normalizedRotation =
          "altKey" in event && event.altKey
            ? Math.round(nextRotation)
            : Math.round(nextRotation / 5) * 5;

        const previewRotation = ((normalizedRotation % 360) + 360) % 360;
        setRotationSession((current) =>
          current && current.previewRotation !== previewRotation
            ? {
                ...current,
                previewRotation,
              }
            : current
        );
      };

      const handleMouseMove = (event: MouseEvent) => {
        updateRotationFromEvent(event);
      };

      const handleTouchMove = (event: TouchEvent) => {
        event.preventDefault();
        updateRotationFromEvent(event);
      };

      const cleanupListeners = () => {
        container.style.cursor = "";
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handlePointerUp);
        window.removeEventListener("touchmove", handleTouchMove);
        window.removeEventListener("touchend", handlePointerUp);
        window.removeEventListener("touchcancel", handlePointerCancel);
        window.removeEventListener("blur", handlePointerCancel);
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      };

      const handlePointerUp = () => {
        if (finished) return;
        finished = true;
        const activeSession = useEditor.getState().ui.rotationSession;
        cleanupListeners();
        finishRotationHistorySession(() => {
          if (!activeSession) return;
          if (
            normalizeRotationDegrees(activeSession.previewRotation) ===
            normalizeRotationDegrees(activeSession.initialRotation)
          ) {
            return;
          }
          updateShapeRef.current(activeSession.shapeId, {
            rotation: activeSession.previewRotation,
          });
        });
        setRotationSession(null);
      };

      const handlePointerCancel = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();
        cancelRotationHistorySession();
        setRotationSession(null);
      };

      const handleVisibilityChange = () => {
        if (document.visibilityState !== "hidden") return;
        handlePointerCancel();
      };

      const cleanup = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();
        cancelRotationHistorySession();
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handlePointerUp);
      window.addEventListener("touchmove", handleTouchMove, {
        passive: false,
      });
      window.addEventListener("touchend", handlePointerUp);
      window.addEventListener("touchcancel", handlePointerCancel);
      window.addEventListener("blur", handlePointerCancel);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      rotationEffectCleanupRef.current = cleanup;
    }, [
      cancelRotationHistorySession,
      finishRotationHistorySession,
      rotationSessionKey,
      setRotationSession,
    ]);

    useEffect(
      () => () => {
        rotationEffectCleanupRef.current?.();
        rotationEffectCleanupRef.current = null;
      },
      []
    );

    const handleContinueEditing = useCallback(
      (polylineId: string) => {
        const shape = shapeById[polylineId];
        if (!shape || shape.kind !== "polyline") return;
        setDraftSourceShapeId(shape.id);
        setDraftForceClosed(Boolean(shape.closed));
        setDraftPath(
          shape.points.map((point) => ({ ...point, z: point.z ?? 0 }))
        );
        setSelection([]);
        setVertexSel(null);
        setActiveTool("polyline");
      },
      [
        shapeById,
        setActiveTool,
        setDraftPath,
        setDraftForceClosed,
        setDraftSourceShapeId,
        setSelection,
        setVertexSel,
      ]
    );

    const pointPath =
      !readOnly &&
      displaySingleSelectedShape?.kind === "polyline" &&
      !displaySingleSelectedShape.locked &&
      effectiveVertexSel?.shapeId === displaySingleSelectedShape.id
        ? displaySingleSelectedShape
        : null;
    const menuPoint =
      pointPath && effectiveVertexSel
        ? pointPath.points[effectiveVertexSel.idx]
        : null;
    // A grip is an HTML overlay outside the Konva stage. Forward only
    // multi-touch events originating there so a pinch can span both layers.
    const waypointControls = useRef<HTMLDivElement>(null);
    const forwardGripGesture = useEffectEvent((evt: TouchEvent) => {
      if (evt.type === "touchstart" && evt.touches.length === 2) {
        clearMobilePathPointer();
        onTouchStart({ evt, target: evt.target });
      } else if (evt.type === "touchmove" && evt.touches.length === 2)
        onTouchMove({ evt });
      else if (
        (evt.type === "touchend" || evt.type === "touchcancel") &&
        touchInteractionModeRef.current === "viewportGesture"
      )
        onTouchEnd({ evt });
    });

    const hasWaypointControls = !!menuPoint;
    useEffect(() => {
      const controls = waypointControls.current;
      if (!isMobile || !hasWaypointControls || !controls) return;
      const forward = (event: TouchEvent) => forwardGripGesture(event);
      const events = [
        "touchstart",
        "touchmove",
        "touchend",
        "touchcancel",
      ] as const;
      for (const type of events)
        controls.addEventListener(type, forward, { passive: false });
      return () => {
        for (const type of events) controls.removeEventListener(type, forward);
      };
    }, [isMobile, hasWaypointControls]);
    const shapeNodeViewportScale = isMobile ? stageTransform.scale : 1;

    // Memoize the shape nodes so that high-frequency local state changes
    // (cursor position, snap target, panning) do not trigger O(n)
    // JSX re-creation and React reconciliation for every shape on every frame.
    const linkedIds = useMemo(
      () =>
        new Set(
          designShapes.flatMap((s) =>
            s.kind === "polyline"
              ? s.points.flatMap((p) =>
                  p.passage ? [p.passage.obstacleId] : []
                )
              : []
          )
        ),
      [designShapes]
    );
    const shapeNodes = useMemo(
      () => {
        // Render polylines first so obstacles (gates, flags, etc.) are drawn on
        // top — the race line passes visually under the gates.
        const filtered = designShapes.filter(
          (shape) => shape.id !== draftSourceShapeId
        );
        const ordered = [
          ...filtered.filter((s) => s.kind === "polyline"),
          ...filtered.filter((s) => s.kind !== "polyline"),
        ];
        return ordered.map((shape) => {
          const allowInteraction = activeTool === "select" && !readOnly;
          return (
            <TrackShapeNode
              key={shape.id}
              allowInteraction={allowInteraction}
              contentDragActiveRef={contentDragActiveRef}
              designPpm={design.field.ppm}
              dragBound={dragBound}
              dragSnapRef={dragSnapRef}
              effectiveVertexSel={effectiveVertexSel}
              hoveredWaypoint={hoveredWaypoint}
              viewportScale={shapeNodeViewportScale}
              isDark={isDark}
              isHovered={hoveredShapeId === shape.id}
              isMobile={isMobile}
              mobileMultiSelectEnabled={mobileMultiSelectEnabled}
              isSelected={
                activeTool === "select" && selectionIdSet.has(shape.id)
              }
              selectionCount={selection.length}
              groupDragOffsetPx={
                groupDragPreview && groupDragIdSet.has(shape.id)
                  ? {
                      x: groupDragPreview.dx,
                      y: groupDragPreview.dy,
                    }
                  : null
              }
              onMobileMultiSelectStart={onMobileMultiSelectStart}
              onShapeContextMenu={openShapeContextMenu}
              onSelectOnly={selectOnlyShape}
              onToggleSelection={toggleShapeSelection}
              snapEnabled={snapEnabled}
              setSelection={setSelection}
              selectedSegmentIndex={
                segmentSel?.shapeId === shape.id
                  ? segmentSel.segmentIndex
                  : null
              }
              selectedSegmentPoint={
                segmentSel?.shapeId === shape.id ? segmentSel.point : null
              }
              setSegmentSelection={setSegmentSel}
              setVertexSel={setVertexSel}
              shape={getDisplayShape(shape)}
              syncSplitView={syncSplitView || linkedIds.has(shape.id)}
              shapeRef={(node) => {
                shapeRefs.current[shape.id] = node;
              }}
              setDragSnapPreview={setDragSnapPreview}
              resolveShapeDragPosition={resolveShapeDragPosition}
              resolveWaypointDragPosition={resolveWaypointDragPosition}
              setPolylinePoints={setPolylinePoints}
              updateShape={updateShape}
            />
          );
        });
      },
      // cursor, snapTarget and other high-frequency local state
      // are intentionally absent — they are not referenced inside the callback.
      [
        activeTool,
        contentDragActiveRef,
        design.field.ppm,
        designShapes,
        dragBound,
        dragSnapRef,
        draftSourceShapeId,
        effectiveVertexSel,
        getDisplayShape,
        groupDragIdSet,
        groupDragPreview,
        hoveredShapeId,
        hoveredWaypoint,
        isDark,
        isMobile,
        mobileMultiSelectEnabled,
        onMobileMultiSelectStart,
        openShapeContextMenu,
        readOnly,
        resolveShapeDragPosition,
        resolveWaypointDragPosition,
        snapEnabled,
        syncSplitView,
        shapeNodeViewportScale,
        linkedIds,
        segmentSel,
        selectOnlyShape,
        selection.length,
        selectionIdSet,
        setDragSnapPreview,
        setPolylinePoints,
        setSegmentSel,
        setSelection,
        setVertexSel,
        toggleShapeSelection,
        updateShape,
      ]
    );

    const mobileShapeHitTargets = useMemo(() => {
      if (!isMobile || activeTool !== "select" || readOnly) return null;

      return designShapes
        .filter(
          (shape): shape is Exclude<Shape, PolylineShape> =>
            shape.kind !== "polyline" && shape.id !== draftSourceShapeId
        )
        .map((shape) => (
          <MobileShapeHitTarget
            key={`mobile-shape-hit-${shape.id}`}
            contentDragActiveRef={contentDragActiveRef}
            designPpm={design.field.ppm}
            dragBound={dragBound}
            dragSnapRef={dragSnapRef}
            groupDragOffsetPx={
              groupDragPreview && groupDragIdSet.has(shape.id)
                ? {
                    x: groupDragPreview.dx,
                    y: groupDragPreview.dy,
                  }
                : null
            }
            isSelected={selectionIdSet.has(shape.id)}
            mobileMultiSelectEnabled={mobileMultiSelectEnabled}
            onMobileMultiSelectStart={onMobileMultiSelectStart}
            onSelectOnly={selectOnlyShape}
            onToggleSelection={toggleShapeSelection}
            resolveShapeDragPosition={resolveShapeDragPosition}
            selectionCount={selection.length}
            setDragSnapPreview={setDragSnapPreview}
            shape={shape}
            shapeRefs={shapeRefs}
            snapEnabled={snapEnabled}
            updateShape={updateShape}
            viewportScale={stageTransform.scale}
          />
        ));
    }, [
      activeTool,
      contentDragActiveRef,
      design.field.ppm,
      designShapes,
      dragBound,
      dragSnapRef,
      draftSourceShapeId,
      groupDragIdSet,
      groupDragPreview,
      isMobile,
      mobileMultiSelectEnabled,
      onMobileMultiSelectStart,
      readOnly,
      resolveShapeDragPosition,
      selectOnlyShape,
      selection.length,
      selectionIdSet,
      setDragSnapPreview,
      snapEnabled,
      stageTransform.scale,
      toggleShapeSelection,
      updateShape,
    ]);

    return (
      <ContextMenu
        onOpenChange={(open) => {
          if (open) return;
          contextMenuHandledRef.current = false;
          setContextMenu(null);
        }}
      >
        {!readOnly ? (
          <TrackCanvasShortcuts
            activeTool={activeTool}
            addShapes={addShapes}
            cancelDraftPath={cancelDraftPath}
            containerRef={containerRef}
            designFieldGridStep={design.field.gridStep}
            shapeById={shapeById}
            draftPath={draftPath}
            duplicateShapes={duplicateShapes}
            effectiveVertexSel={effectiveVertexSel}
            finalizePath={finalizePath}
            fitFieldToViewport={fitFieldToViewport}
            beginInteraction={beginInteraction}
            nudgeShapes={nudgeShapes}
            pauseHistory={pauseHistory}
            removeShapes={removeShapes}
            removePolylinePoint={removePolylinePoint}
            resumeHistory={resumeHistory}
            rotateShapes={rotateShapes}
            selection={selection}
            setActiveTool={setActiveTool}
            undoDraftPoint={undoDraftPoint}
            setManualView={setManualView}
            setSelection={setSelection}
            setVertexSel={setVertexSel}
            endInteraction={endInteraction}
          />
        ) : null}
        <ContextMenuTrigger asChild>
          <div
            ref={containerRef}
            className="relative h-full w-full overflow-hidden"
            onContextMenu={handleCanvasContextMenu}
            onPointerCancel={clearMobilePathPointer}
            onPointerDownCapture={handleCanvasPointerDown}
            onPointerLeave={clearMobilePathPointer}
            onPointerUpCapture={handleCanvasPointerUp}
            onTouchCancelCapture={clearMobilePathPointer}
            onTouchEndCapture={handleCanvasTouchEndCapture}
            onTouchStartCapture={handleCanvasTouchStartCapture}
            style={{
              cursor: cursorStyle,
              touchAction: "none",
              height:
                drawing && mobileLayout
                  ? "calc(100% - 9.5rem - env(safe-area-inset-bottom))"
                  : undefined,
            }}
          >
            <div
              className="border-border/60 bg-card/80 text-muted-foreground pointer-events-none absolute z-20 flex max-w-[min(32rem,calc(100vw-7rem))] flex-col gap-1 rounded-md border px-2 py-1 text-[11px] backdrop-blur"
              style={{
                top: RULER_SIZE + 6,
                left: RULER_SIZE + 6,
                display: showDesktopCanvasChrome && !drawing ? "flex" : "none",
              }}
            >
              {!drawing && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{fieldLabel}</span>
                  <span className="text-border">·</span>
                  <span>{tCanvas("grid", { grid: gridLabel })}</span>
                  <span className="text-border">·</span>
                  <span>
                    {snapEnabled ? tCanvas("snapOn") : tCanvas("snapOff")}
                  </span>
                </div>
              )}
            </div>
            <div
              className="border-border/60 bg-card/80 text-muted-foreground/70 pointer-events-none absolute top-10.5 right-2 z-20 rounded-md border px-2 py-1 text-[11px] backdrop-blur"
              style={{
                top: RULER_SIZE + 6,
                display: showDesktopCanvasChrome ? "block" : "none",
              }}
            >
              <span className="text-foreground/60 font-medium">
                {tCanvas("midClick")}
              </span>{" "}
              {tCanvas("pan")} ·{" "}
              <span className="text-foreground/60 font-medium">
                {tCanvas("rightClick")}
              </span>{" "}
              {tCanvas("menu")} ·{" "}
              <span className="text-foreground/60 font-medium">Alt</span>{" "}
              {tCanvas("bypass")}
            </div>
            <div
              className="absolute right-2 z-20"
              style={{
                top: RULER_SIZE + 34,
                display: showDesktopCanvasChrome ? "block" : "none",
              }}
            >
              <Tooltip>
                <TooltipTrigger
                  onClick={() => {
                    setManualView(false);
                    fitFieldToViewport();
                  }}
                  className="border-border/60 bg-card/85 text-muted-foreground hover:bg-card hover:text-foreground flex size-8 items-center justify-center rounded-md border shadow-xs backdrop-blur transition-colors"
                  aria-label={tCanvas("fitToWindow")}
                >
                  <Scan className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent side="left">
                  {tCanvas("fitToWindow")}{" "}
                  <span className="ml-1 font-mono text-[11px] opacity-65">
                    0
                  </span>
                </TooltipContent>
              </Tooltip>
            </div>
            <Stage
              width={viewportSize.width}
              height={viewportSize.height}
              ref={handleStageRef}
              draggable={activeTool === "grab" && !readOnly}
              onDragStart={onStageDragStart}
              onDragMove={onStageDragMove}
              onDragEnd={onStageDragEnd}
              onWheel={onWheel}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              onTouchCancel={clearPress}
              onTap={onTap}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseLeave={onMouseLeave}
              onMouseUp={onMouseUp}
            >
              {/* Stable field layer: grid + borders — only redraws on design/theme change */}
              <Layer listening={false}>
                <MapReferenceLayer
                  field={design.field}
                  heightPx={heightPx}
                  mapReference={design.mapReference ?? null}
                  widthPx={widthPx}
                />
                <StableFieldContent
                  fieldLabel={fieldLabel}
                  grid={grid}
                  heightPx={heightPx}
                  isDark={isDark}
                  stepPx={stepPx}
                  widthPx={widthPx}
                />
              </Layer>

              {/* Shapes layer */}
              <Layer>
                <RaceLineZoom.Provider value={stageTransform.scale}>
                  {shapeNodes}
                </RaceLineZoom.Provider>
                {mobileShapeHitTargets}
                {activeTool === "select" &&
                  !readOnly &&
                  !mobileMultiSelectEnabled &&
                  selection.length > 1 &&
                  selectionFrame && (
                    <Group
                      x={selectionFrame.x + (groupDragPreview?.dx ?? 0)}
                      y={selectionFrame.y + (groupDragPreview?.dy ?? 0)}
                      draggable
                      dragBoundFunc={dragBound}
                      onMouseDown={(event) => {
                        event.cancelBubble = true;
                      }}
                      onTap={(event) => {
                        event.cancelBubble = true;
                      }}
                      onContextMenu={(event) => {
                        event.cancelBubble = true;
                        openContextMenuForSelection(selectionRef.current);
                      }}
                      onDragStart={(event) => {
                        event.cancelBubble = true;
                        dragSnapRef.current =
                          snapEnabled &&
                          !(
                            event.evt.altKey ||
                            event.evt.metaKey ||
                            event.evt.shiftKey
                          );
                        setDragSnapPreview(null);
                        beginInteraction();
                        setGroupDragPreview({
                          ids: [...selection],
                          origin: { x: selectionFrame.x, y: selectionFrame.y },
                          dx: 0,
                          dy: 0,
                        });
                      }}
                      onDragMove={(event) => {
                        event.cancelBubble = true;
                        const current = event.currentTarget.position();
                        const resolved = resolveGroupDragPosition(
                          current,
                          selectionFrame,
                          dragSnapRef.current,
                          selectionRef.current
                        );
                        setDragSnapPreview(
                          resolved.snapped ? resolved.snapPoint : null
                        );
                        event.currentTarget.position(resolved.dragPosition);
                        setGroupDragPreview((existing) =>
                          existing
                            ? {
                                ...existing,
                                dx: resolved.dragPosition.x - existing.origin.x,
                                dy: resolved.dragPosition.y - existing.origin.y,
                              }
                            : existing
                        );
                      }}
                      onDragEnd={(event) => {
                        event.cancelBubble = true;
                        const resolved = resolveGroupDragPosition(
                          event.currentTarget.position(),
                          selectionFrame,
                          dragSnapRef.current,
                          selectionRef.current
                        );
                        event.currentTarget.position(resolved.finalPosition);
                        setDragSnapPreview(null);
                        const activePreview = groupDragPreview;
                        setGroupDragPreview(null);
                        endInteraction();
                        const origin = activePreview?.origin ?? {
                          x: selectionFrame.x,
                          y: selectionFrame.y,
                        };
                        const ids = activePreview?.ids ?? [...selection];
                        applyGroupDragDelta(
                          ids,
                          resolved.finalPosition.x - origin.x,
                          resolved.finalPosition.y - origin.y
                        );
                      }}
                    >
                      <Rect
                        width={selectionFrame.width}
                        height={selectionFrame.height}
                        fill={isDark ? "#60a5fa12" : "#3b82f610"}
                        strokeEnabled={false}
                        cornerRadius={8}
                      />
                      {groupedSelectionLabel && (
                        <Group x={10} y={-28} listening={false}>
                          <Rect
                            width={Math.max(
                              54,
                              groupedSelectionLabel.length * 7.2 + 18
                            )}
                            height={20}
                            fill={isDark ? "#082f49" : "#e0f2fe"}
                            stroke={isDark ? "#38bdf8" : "#0284c7"}
                            strokeWidth={1}
                            cornerRadius={999}
                            opacity={0.96}
                          />
                          <Text
                            x={0}
                            y={4}
                            width={Math.max(
                              54,
                              groupedSelectionLabel.length * 7.2 + 18
                            )}
                            align="center"
                            text={groupedSelectionLabel}
                            fontSize={11}
                            fontStyle="600"
                            fill={isDark ? "#e0f2fe" : "#075985"}
                          />
                        </Group>
                      )}
                    </Group>
                  )}
              </Layer>

              {!readOnly ? (
                <TrackCanvasEditorOverlays
                  activeTool={activeTool}
                  cursor={drawing ? null : cursor}
                  designPpm={design.field.ppm}
                  closing={!!draftCloseTarget}
                  preview={preview}
                  leftEdge={-stageTransform.x / stageTransform.scale}
                  topEdge={-stageTransform.y / stageTransform.scale}
                  ghost={ghost}
                  rightEdge={
                    (viewportSize.width - stageTransform.x) /
                    stageTransform.scale
                  }
                  bottomEdge={
                    (viewportSize.height - stageTransform.y) /
                    stageTransform.scale
                  }
                  viewportScale={stageTransform.scale}
                  draftPointsPx={draftPointsPx}
                  draftPreviewSmoothPx={draftPreviewSmoothPx}
                  dragSnapPreview={dragSnapPreview}
                  effectiveSelectionFrame={
                    selection.length > 1 ? effectiveSelectionFrame : null
                  }
                  frontLabel={t("canvas.frontLabel")}
                  hoverCell={hoverCell}
                  isDark={isDark}
                  magneticSnapRadiusPx={magneticSnapRadiusPx}
                  marqueeRect={marqueeRect}
                  onRotateStart={(event) => {
                    if (
                      !singleSelectedShape ||
                      singleSelectedShape.locked ||
                      !rotationGuide
                    ) {
                      return;
                    }

                    event.cancelBubble = true;
                    const stage = stageRef.current;
                    const pointer = stage?.getRelativePointerPosition();
                    if (!pointer) return;
                    if (!startRotationHistorySession()) return;

                    const startAngle =
                      (Math.atan2(
                        pointer.y - rotationGuide.center.y,
                        pointer.x - rotationGuide.center.x
                      ) *
                        180) /
                      Math.PI;

                    setRotationSession({
                      center: rotationGuide.center,
                      shapeId: singleSelectedShape.id,
                      initialRotation: singleSelectedShape.rotation,
                      previewRotation: singleSelectedShape.rotation,
                      startAngle,
                      startRotation: singleSelectedShape.rotation - 90,
                    });
                  }}
                  rotationGuide={rotationGuide}
                  showAngleLabel={rotationSession !== null}
                  showFrontLabel={
                    !!displaySingleSelectedShape &&
                    hasFrontBackOrientation(displaySingleSelectedShape)
                  }
                  showRotationGuide={activeTool === "select"}
                  snapRadiusMeters={snapRadiusMeters}
                  snapTarget={bypass || radiusPreview ? null : snapTarget}
                  stepPx={stepPx}
                />
              ) : null}

              <Layer>
                {obstacleNumberMap &&
                  designShapes
                    .filter((shape) => shape.id !== draftSourceShapeId)
                    .map((shape) => {
                      const obstacleNumber = obstacleNumberMap.get(shape.id);
                      if (typeof obstacleNumber !== "number") return null;

                      const bounds = getShapeLocalBounds(
                        shape,
                        design.field.ppm
                      );
                      if (!bounds) return null;

                      // Keep the approach and exit clear while placing points.
                      const gap = 16 / stageTransform.scale;
                      const localX = drawing
                        ? bounds.x - gap
                        : bounds.x + bounds.width / 2;
                      const localY = drawing
                        ? bounds.y + bounds.height / 2
                        : bounds.y - gap;
                      const radians = (shape.rotation * Math.PI) / 180;
                      const rotatedX =
                        localX * Math.cos(radians) - localY * Math.sin(radians);
                      const rotatedY =
                        localX * Math.sin(radians) + localY * Math.cos(radians);
                      const offset =
                        groupDragPreview && groupDragIdSet.has(shape.id)
                          ? {
                              x: groupDragPreview.dx,
                              y: groupDragPreview.dy,
                            }
                          : { x: 0, y: 0 };
                      const x =
                        m2px(
                          shape.kind === "polyline" ? 0 : shape.x,
                          design.field.ppm
                        ) +
                        rotatedX +
                        offset.x;
                      const y =
                        m2px(
                          shape.kind === "polyline" ? 0 : shape.y,
                          design.field.ppm
                        ) +
                        rotatedY +
                        offset.y;

                      return (
                        <Group
                          key={`obstacle-number-${shape.id}`}
                          listening={false}
                          x={x}
                          y={y}
                          scaleX={1 / stageTransform.scale}
                          scaleY={1 / stageTransform.scale}
                        >
                          <Circle
                            radius={10}
                            fill={
                              selectionIdSet.has(shape.id)
                                ? "#0f172a"
                                : "#111827"
                            }
                            stroke={
                              selectionIdSet.has(shape.id)
                                ? "#60a5fa"
                                : "#94a3b8"
                            }
                            strokeWidth={selectionIdSet.has(shape.id) ? 1.5 : 1}
                            opacity={0.96}
                          />
                          <Text
                            x={-10}
                            y={-9}
                            width={20}
                            height={20}
                            align="center"
                            verticalAlign="middle"
                            text={String(obstacleNumber)}
                            fontSize={11}
                            fontStyle="700"
                            fill="#f8fafc"
                          />
                        </Group>
                      );
                    })}
              </Layer>
            </Stage>

            {showRulers && (
              <>
                <div
                  className="pointer-events-none absolute z-10"
                  style={{ top: 0, left: RULER_SIZE }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: viewportSize.width - RULER_SIZE,
                      height: RULER_SIZE,
                    }}
                  >
                    <CanvasRuler
                      orientation="h"
                      stageTransform={{
                        ...stageTransform,
                        x: stageTransform.x - RULER_SIZE,
                      }}
                      ppm={design.field.ppm}
                      gridStep={design.field.gridStep}
                      length={viewportSize.width - RULER_SIZE}
                      isDark={isDark}
                      unitSystem={unitSystem}
                    />
                  </div>
                </div>
                <div
                  className="pointer-events-none absolute z-10"
                  style={{ top: RULER_SIZE, left: 0 }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: RULER_SIZE,
                      height: viewportSize.height - RULER_SIZE,
                    }}
                  >
                    <CanvasRuler
                      orientation="v"
                      stageTransform={{
                        ...stageTransform,
                        y: stageTransform.y - RULER_SIZE,
                      }}
                      ppm={design.field.ppm}
                      gridStep={design.field.gridStep}
                      length={viewportSize.height - RULER_SIZE}
                      isDark={isDark}
                      unitSystem={unitSystem}
                    />
                  </div>
                </div>
                <div
                  className="pointer-events-none absolute z-10"
                  style={{
                    top: 0,
                    left: 0,
                    width: RULER_SIZE,
                    height: RULER_SIZE,
                    background: isDark ? "#070b12" : "#f2f4f7",
                    borderRight: isDark
                      ? "1px solid #1a2636"
                      : "1px solid #c8d2db",
                    borderBottom: isDark
                      ? "1px solid #1a2636"
                      : "1px solid #c8d2db",
                  }}
                />
              </>
            )}
          </div>
        </ContextMenuTrigger>

        {!drawing &&
          singleSelectedShape?.kind === "polyline" &&
          !singleSelectedShape.locked &&
          displaySingleSelectedShape?.kind === "polyline" && (
            <PassageFeedback
              key={singleSelectedShape.id}
              original={singleSelectedShape}
              path={displaySingleSelectedShape}
              shapes={shapeById}
              scale={design.field.ppm * stageTransform.scale}
              x={stageTransform.x}
              y={stageTransform.y}
              focus={(x, y) => {
                const stage = stageRef.current;
                if (!stage) return;
                stage.position({
                  x:
                    viewportSize.width / 2 -
                    x * design.field.ppm * stage.scaleX(),
                  y:
                    viewportSize.height / 2 -
                    y * design.field.ppm * stage.scaleY(),
                });
                setManualView(true);
                syncTransform();
              }}
            />
          )}
        {menuPoint && pointPath && effectiveVertexSel && (
          <div
            className="pointer-events-none absolute inset-0"
            ref={waypointControls}
          >
            <WaypointEditor
              key={pointPath.id + ":" + effectiveVertexSel.idx}
              pixelsPerMeter={design.field.ppm * stageTransform.scale}
              panBy={(dy) => {
                const stage = stageRef.current;
                if (!stage) return;
                stage.y(stage.y() + dy);
                setManualView(true);
                syncTransform();
              }}
              path={pointPath}
              idx={effectiveVertexSel.idx}
              mobile={mobileLayout}
              anchor={{
                x:
                  stageTransform.x +
                  menuPoint.x * design.field.ppm * stageTransform.scale,
                y:
                  stageTransform.y +
                  menuPoint.y * design.field.ppm * stageTransform.scale,
                width: viewportSize.width,
                height: viewportSize.height,
              }}
            />
          </div>
        )}
        {drawing && (
          <div
            className="pointer-events-none absolute inset-x-0 z-30 flex justify-center px-3"
            style={{
              bottom: mobileLayout
                ? "calc(5.1rem + env(safe-area-inset-bottom))"
                : "1.25rem",
            }}
          >
            <div
              className={
                mobileLayout
                  ? "pointer-events-auto w-full max-w-sm"
                  : "pointer-events-auto"
              }
            >
              <RaceLineDrawingBar
                compact={mobileLayout || viewportSize.width < 460}
                count={draftPath.length}
                closing={!!draftCloseTarget}
                onUndo={undoDraftPoint}
                onDone={() => finalizePath()}
                onClose={() => finalizePath(true)}
                onCancel={cancelDraftPath}
              />
            </div>
          </div>
        )}
        {contextMenu && (
          <CanvasContextMenuContent
            contextMenu={contextMenu}
            onAddWaypoint={addWaypointToSelectedSegment}
            onClose={() => setContextMenu(null)}
            onContinueEditing={handleContinueEditing}
            onClosePolyline={closePolyline}
            onDuplicate={duplicateShapes}
            onGroupSelection={groupSelection}
            onJoinPolylines={joinPolylines}
            onToggleLock={setShapesLocked}
            onBringForward={bringForward}
            onSendBackward={sendBackward}
            onRotate={rotateShapes}
            onUngroupSelection={ungroupSelection}
            onDelete={removeShapes}
            onDeleteWaypoint={deleteSelectedWaypoint}
          />
        )}
      </ContextMenu>
    );
  })
);

export default TrackCanvas;

function useDraftPreview(
  drawing: boolean,
  points: PolylinePoint[],
  fitted: PolylinePoint[],
  source: PolylineShape | null,
  ppm: number,
  closing: boolean,
  x: number | undefined,
  y: number | undefined,
  pass: PolylinePoint | null
) {
  const prepareLeg = useMemo(
    () =>
      drawing && points.length
        ? prepareDraftPreview(points, fitted, ppm, source)
        : null,
    [drawing, points, fitted, ppm, source]
  );
  return useMemo(() => {
    if (!prepareLeg || x === undefined || y === undefined) return null;
    if (closing) return previewLoop(points, ppm, source);
    return prepareLeg(pass ?? { x, y, z: points.at(-1)?.z });
  }, [prepareLeg, x, y, closing, points, ppm, source, pass]);
}
