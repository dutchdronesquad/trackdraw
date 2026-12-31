import {
  hasExceededTapMoveThreshold,
  MOBILE_TAP_MOVE_THRESHOLD_PX,
} from "@/lib/canvas/interaction-helpers";
import {
  onTouchInterrupted,
  PAN_THROUGH,
} from "@/components/canvas/editor/viewport-touch";
import { useMobileDock } from "@/store/mobile-dock";
import { getLeadIn } from "@/lib/track/lead-in";
import { prepareFlow } from "@/lib/track/flow-edit";
import { isTurn } from "@/lib/track/turns";
import { useEditor } from "@/store/editor";
import {
  coincidentWaypoints,
  MOBILE_WAYPOINT_RADIUS_PX,
  nearestRaceLinePoint,
  nearestTouchWaypoint,
  passageAt,
  snapOpeningHeight,
  type Insertion,
} from "@/lib/track/race-line-points";
import { raceLinePalette } from "@/lib/track/race-line-color";
import { HeightRaceLine } from "@/components/canvas/renderers/HeightRaceLine";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Circle, Group, Line, Rect } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { Vector2d } from "konva/lib/types";
import {
  getPolylineSmoothSegmentPointsPx,
  getPolylineSmoothPointsPx,
} from "@/lib/track/polyline-derived";
import { isTouchLikeEvent } from "@/lib/canvas/shared";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { m2px, px2m } from "@/lib/track/units";
import type { PolylinePoint, PolylineShape } from "@/lib/types";

// Subscribe only line renderers to zoom. The rest of the desktop shape tree stays memoized.
export const RaceLineZoom = createContext(1);

export interface PolylineShapeContentProps {
  allowInteraction: boolean;
  designPpm: number;
  dragSnapRef: React.RefObject<boolean>;
  effectiveVertexSel: { shapeId: string; idx: number } | null;
  hoveredWaypoint: { shapeId: string; idx: number } | null;
  isMobile: boolean;
  isSelected: boolean;
  onPathContextMenu?: (segmentIndex: number) => void;
  path: PolylineShape;
  snapEnabled: boolean;
  selectedSegmentIndex: number | null;
  selectedSegmentPoint: { x: number; y: number } | null;
  resolveWaypointDragPosition: (
    pos: Vector2d,
    snapEnabled: boolean,
    sourcePathId?: string
  ) => Vector2d;
  setSelection: (ids: string[]) => void;
  setDragSnapPreview: React.Dispatch<
    React.SetStateAction<{ x: number; y: number } | null>
  >;
  setSegmentSelection: (
    value: {
      shapeId: string;
      segmentIndex: number;
      point: { x: number; y: number };
    } | null
  ) => void;
  setVertexSel: (value: { shapeId: string; idx: number } | null) => void;
  setPolylinePoints: (id: string, points: PolylinePoint[]) => void;
}

function startAnimationLoop(
  frameRef: { current: number | null },
  renderFrame: () => boolean
) {
  function tick() {
    if (renderFrame()) {
      frameRef.current = window.requestAnimationFrame(tick);
    }
  }

  frameRef.current = window.requestAnimationFrame(tick);
}

export function PolylineShapeContent({
  allowInteraction,
  designPpm,
  dragSnapRef,
  effectiveVertexSel,
  hoveredWaypoint,
  isMobile,
  isSelected,
  onPathContextMenu,
  path,
  snapEnabled,
  selectedSegmentIndex,
  selectedSegmentPoint,
  resolveWaypointDragPosition,
  setSelection,
  setDragSnapPreview,
  setSegmentSelection,
  setVertexSel,
  setPolylinePoints,
}: PolylineShapeContentProps) {
  const viewportScale = useContext(RaceLineZoom);
  const waypointDragSessionRef = useRef<{
    cleanup: (() => void) | null;
    hasMoved: boolean;
    idx: number;
    initialClient: { x: number; y: number };
    initialPointPx: Vector2d;
    lastResolved: Vector2d;
    latestClient: { x: number; y: number } | null;
    offset: Vector2d;
    pull: boolean;
    flow: ReturnType<typeof prepareFlow> | null;
    leadIn?: PolylineShape["leadIn"];
    stage: KonvaStage;
    touchIdentifier: number | null;
  } | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const strokePx = m2px(
    path.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH,
    designPpm
  );
  const minSelectionStrokePx =
    (isMobile ? 44 : 30) / Math.max(viewportScale, 0.1);
  const selectionStrokePx = isMobile
    ? Math.max(22, minSelectionStrokePx, strokePx + 18)
    : Math.max(14, minSelectionStrokePx, strokePx + 10);
  const pointsPxMemo = useMemo(() => {
    const basePoints =
      path.closed && path.points.length > 1
        ? [...path.points, path.points[0]]
        : path.points;

    return basePoints.flatMap((point) => [
      m2px(point.x, designPpm),
      m2px(point.y, designPpm),
    ]);
  }, [designPpm, path.closed, path.points]);
  const smoothPx = useMemo(
    () => getPolylineSmoothPointsPx(path, designPpm),
    [designPpm, path]
  );
  // Position handles in track coordinates but size them in screen pixels.
  const handleScale = 1 / viewportScale;
  const [target, setTarget] = useState<Insertion | null>(null);
  const suppressLineTap = useRef(false);
  const lineTouchStart = useRef<Vector2d | null>(null);
  const clientToStagePoint = useCallback(
    (stage: KonvaStage, client: { x: number; y: number }) => {
      const stageBox = stage.container().getBoundingClientRect();
      const scaleX = stage.scaleX() || 1;
      const scaleY = stage.scaleY() || 1;
      return {
        x: (client.x - stageBox.left - stage.x()) / scaleX,
        y: (client.y - stageBox.top - stage.y()) / scaleY,
      };
    },
    []
  );

  const applyWaypointDragFrame = useCallback(() => {
    const session = waypointDragSessionRef.current;
    if (!session || !session.latestClient) return;

    const pointer = clientToStagePoint(session.stage, session.latestClient);
    const rawPosition = {
      x: pointer.x + session.offset.x,
      y: pointer.y + session.offset.y,
    };
    const hasPhysicallyMoved =
      Math.abs(session.latestClient.x - session.initialClient.x) > 3 ||
      Math.abs(session.latestClient.y - session.initialClient.y) > 3;
    if (session.pull && session.flow) {
      if (
        !session.hasMoved &&
        Math.hypot(
          session.latestClient.x - session.initialClient.x,
          session.latestClient.y - session.initialClient.y
        ) < (session.touchIdentifier === null ? 5 : 8)
      )
        return;
      if (
        session.hasMoved &&
        session.lastResolved.x === rawPosition.x &&
        session.lastResolved.y === rawPosition.y
      )
        return;
      session.lastResolved = rawPosition;
      session.hasMoved = true;
      if (session.touchIdentifier !== null)
        useMobileDock.getState().setMapDrag(true);
      suppressLineTap.current = true;
      setTarget(null);
      const points = session.flow.apply(
        (rawPosition.x - session.initialPointPx.x) / designPpm,
        (rawPosition.y - session.initialPointPx.y) / designPpm
      );
      useEditor
        .getState()
        .setLiveShapePatch(path.id, { kind: "polyline", points });
      return;
    }
    const resolved = resolveWaypointDragPosition(
      rawPosition,
      hasPhysicallyMoved && dragSnapRef.current,
      path.id
    );
    if (!hasPhysicallyMoved && !session.hasMoved) return;
    if (
      session.hasMoved &&
      session.lastResolved.x === resolved.x &&
      session.lastResolved.y === resolved.y
    )
      return;
    session.lastResolved = resolved;
    session.hasMoved = session.hasMoved || hasPhysicallyMoved;
    if (session.touchIdentifier !== null)
      useMobileDock.getState().setMapDrag(true);

    const isSnapping =
      Math.abs(rawPosition.x - resolved.x) > 0.5 ||
      Math.abs(rawPosition.y - resolved.y) > 0.5;
    setDragSnapPreview(isSnapping ? resolved : null);
    if (session.leadIn) {
      const points = session.leadIn.points.map((p, i) =>
        i === session.idx
          ? { ...p, x: resolved.x / designPpm, y: resolved.y / designPpm }
          : p
      );
      useEditor.getState().setLiveShapePatch(path.id, {
        kind: "polyline",
        leadIn: { ...session.leadIn, points },
      });
      return;
    }
    if (!session.flow) return;
    const points = session.flow.apply(
      (resolved.x - session.initialPointPx.x) / designPpm,
      (resolved.y - session.initialPointPx.y) / designPpm
    );
    const editor = useEditor.getState();
    if (points !== path.points && points[session.idx]?.passage)
      points[session.idx] = { ...points[session.idx], passage: undefined };
    const snap = dragSnapRef.current
      ? snapOpeningHeight(
          points[session.idx],
          Object.values(editor.track.design.shapeById)
        )
      : null;
    if (snap && points[session.idx] !== path.points[session.idx])
      points[session.idx].z = snap.z;
    editor.setLiveShapePatch(path.id, { kind: "polyline", points });
  }, [
    designPpm,
    clientToStagePoint,
    dragSnapRef,
    path.id,
    path.points,
    resolveWaypointDragPosition,
    setDragSnapPreview,
  ]);

  const stopWaypointDrag = useCallback(
    (commit: boolean) => {
      const session = waypointDragSessionRef.current;
      waypointDragSessionRef.current = null;
      if (dragFrameRef.current !== null) {
        window.cancelAnimationFrame(dragFrameRef.current);
        dragFrameRef.current = null;
      }
      session?.cleanup?.();
      setDragSnapPreview(null);

      if (!session?.hasMoved) return;
      useMobileDock.getState().setMapDrag(false);
      if (session.pull && session.touchIdentifier !== null)
        useEditor.getState().setSegmentSelection(null);
      const editor = useEditor.getState();
      const patch = editor.ui.liveShapePatches[path.id];
      editor.clearLiveShapePatch(path.id);
      if (commit && patch?.kind === "polyline" && patch.leadIn)
        editor.updateShape(path.id, { leadIn: patch.leadIn });
      if (commit && patch?.kind === "polyline" && patch.points)
        setPolylinePoints(path.id, patch.points);
    },
    [path.id, setDragSnapPreview, setPolylinePoints]
  );

  const startWaypointDrag = useCallback(
    ({
      client,
      index,
      pointPx,
      snapEnabled,
      stage,
      touchIdentifier,
      hit,
      leadIn,
    }: {
      leadIn?: PolylineShape["leadIn"];
      hit?: Insertion;
      client: { x: number; y: number };
      index: number;
      pointPx: Vector2d;
      snapEnabled: boolean;
      stage: KonvaStage;
      touchIdentifier: number | null;
    }) => {
      stopWaypointDrag(false);
      dragSnapRef.current = snapEnabled;
      const pointer = clientToStagePoint(stage, client);
      waypointDragSessionRef.current = {
        cleanup: null,
        hasMoved: false,
        idx: index,
        initialClient: client,
        initialPointPx: pointPx,
        lastResolved: pointPx,
        latestClient: client,
        offset: {
          x: pointPx.x - pointer.x,
          y: pointPx.y - pointer.y,
        },
        pull: !!hit,
        leadIn,
        flow: leadIn
          ? null
          : prepareFlow(path, index, hit ? "line" : "point", hit?.point),
        stage,
        touchIdentifier,
      };
      setDragSnapPreview(null);

      const updateLatestClient = (nextClient: { x: number; y: number }) => {
        const session = waypointDragSessionRef.current;
        if (!session) return;
        session.latestClient = nextClient;
      };

      startAnimationLoop(dragFrameRef, () => {
        applyWaypointDragFrame();
        if (waypointDragSessionRef.current) {
          return true;
        }
        dragFrameRef.current = null;
        return false;
      });

      const handleMouseMove = (event: MouseEvent) => {
        updateLatestClient({ x: event.clientX, y: event.clientY });
      };

      const handleMouseUp = (e: MouseEvent) => {
        updateLatestClient({ x: e.clientX, y: e.clientY });
        applyWaypointDragFrame();
        stopWaypointDrag(true);
      };

      const handleTouchStart = (event: TouchEvent) => {
        if (event.touches.length > 1) {
          suppressLineTap.current = true;
          stopWaypointDrag(false);
        }
      };
      const handleTouchMove = (event: TouchEvent) => {
        const session = waypointDragSessionRef.current;
        if (!session) return;
        if (event.touches.length !== 1) {
          stopWaypointDrag(false);
          return;
        }
        const touch = Array.from(event.touches).find(
          (candidate) => candidate.identifier === session.touchIdentifier
        );
        if (!touch) return;
        if (event.cancelable) event.preventDefault();
        updateLatestClient({ x: touch.clientX, y: touch.clientY });
      };

      const handleTouchEnd = (event: TouchEvent) => {
        const session = waypointDragSessionRef.current;
        if (!session) return;
        const didEnd = Array.from(event.changedTouches).some(
          (touch) => touch.identifier === session.touchIdentifier
        );
        if (didEnd) {
          applyWaypointDragFrame();
          stopWaypointDrag(true);
        }
      };

      const handleTouchCancel = (event: TouchEvent) => {
        const session = waypointDragSessionRef.current;
        if (!session) return;
        const didCancel = Array.from(event.changedTouches).some(
          (touch) => touch.identifier === session.touchIdentifier
        );
        if (didCancel) {
          stopWaypointDrag(false);
        }
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp, { once: true });
      window.addEventListener("touchstart", handleTouchStart, true);
      window.addEventListener("touchmove", handleTouchMove, { passive: false });
      window.addEventListener("touchend", handleTouchEnd);
      window.addEventListener("touchcancel", handleTouchCancel);

      const session = waypointDragSessionRef.current;
      if (session) {
        session.cleanup = () => {
          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("mouseup", handleMouseUp);
          window.removeEventListener("touchstart", handleTouchStart, true);
          window.removeEventListener("touchmove", handleTouchMove);
          window.removeEventListener("touchend", handleTouchEnd);
          window.removeEventListener("touchcancel", handleTouchCancel);
        };
      }
    },
    [
      applyWaypointDragFrame,
      clientToStagePoint,
      dragSnapRef,
      path,
      setDragSnapPreview,
      stopWaypointDrag,
    ]
  );

  useEffect(
    () => () => {
      stopWaypointDrag(false);
    },
    [stopWaypointDrag]
  );

  const handlePathSelect = (
    event: KonvaEventObject<MouseEvent | TouchEvent>
  ) => {
    event.cancelBubble = true;
    setSelection([path.id]);
    setSegmentSelection(null);
    setVertexSel(null);
  };

  const down = useRef<Vector2d | null>(null);
  const selectNearestSegment = useCallback(
    (pointer: Vector2d) =>
      nearestRaceLinePoint(path, {
        x: px2m(pointer.x, designPpm),
        y: px2m(pointer.y, designPpm),
      }),
    [path, designPpm]
  );
  function insert(hit: Insertion) {
    const idx = hit.segmentIndex + 1;
    setSelection([path.id]);
    useEditor.getState().insertPolylinePoint(path.id, idx, hit.point);
    setVertexSel({ shapeId: path.id, idx });
    setTarget(null);
  }
  function insertionAt(event: KonvaEventObject<MouseEvent | TouchEvent>) {
    const stage = event.target.getStage();
    const pointer = stage?.getRelativePointerPosition();
    if (!stage || !pointer) return null;
    const hit = selectNearestSegment(pointer);
    if (!hit) return null;
    const nearHandle = path.points.some(
      (p) =>
        Math.hypot(p.x - hit.point.x, p.y - hit.point.y) *
          designPpm *
          stage.scaleX() <=
        (isMobile ? 22 : 11)
    );
    return nearHandle ? null : hit;
  }
  const commitSegmentSelection = useCallback(
    (selection: Insertion) => {
      setSegmentSelection({
        shapeId: path.id,
        segmentIndex: selection.segmentIndex,
        point: {
          x: selection.point.x,
          y: selection.point.y,
        },
      });
      setVertexSel(null);
    },
    [path.id, setSegmentSelection, setVertexSel]
  );

  const handleSegmentSelection = useCallback(
    (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
      const pointer = event.target.getStage()?.getRelativePointerPosition();
      if (!pointer) return;
      const selection = selectNearestSegment(pointer);
      if (!selection) return;
      event.cancelBubble = true;
      setSelection([path.id]);
      commitSegmentSelection(selection);
    },
    [commitSegmentSelection, path.id, selectNearestSegment, setSelection]
  );

  const handlePathContextMenu = useCallback(
    (event: KonvaEventObject<PointerEvent>) => {
      const pointer = event.target.getStage()?.getRelativePointerPosition();
      if (!pointer) return;
      const selection = selectNearestSegment(pointer);
      if (!selection) return;
      event.cancelBubble = true;
      setSelection([path.id]);
      commitSegmentSelection(selection);
      onPathContextMenu?.(selection.segmentIndex);
    },
    [
      commitSegmentSelection,
      onPathContextMenu,
      path.id,
      selectNearestSegment,
      setSelection,
    ]
  );

  function pull(
    event: KonvaEventObject<MouseEvent | TouchEvent>,
    hit: Insertion,
    source: Touch | MouseEvent
  ) {
    const stage = event.target.getStage();
    const i = hit.segmentIndex;
    if (
      !stage ||
      isTurn(path.points[i]) ||
      isTurn(path.points[(i + 1) % path.points.length])
    )
      return;
    startWaypointDrag({
      stage,
      client: { x: source.clientX, y: source.clientY },
      pointPx: { x: hit.point.x * designPpm, y: hit.point.y * designPpm },
      index: i,
      hit,
      snapEnabled: false,
      touchIdentifier: "identifier" in source ? source.identifier : null,
    });
  }
  const original = useEditor((state) =>
    isSelected ? state.track.design.shapeById[path.id] : undefined
  );
  const before =
    original?.kind === "polyline" && original.points !== path.points
      ? getPolylineSmoothSegmentPointsPx(original, designPpm)
      : null;

  const palette = raceLinePalette(path);
  const canSelectPath = allowInteraction && !path.locked;
  const activeIndex =
    effectiveVertexSel?.shapeId === path.id ? effectiveVertexSel.idx : null;
  // Several passes can share one position. Show which one is being edited.
  const passage =
    isMobile &&
    canSelectPath &&
    isSelected &&
    activeIndex !== null &&
    coincidentWaypoints(path.points, activeIndex).length > 1
      ? passageAt(path, activeIndex)
      : null;
  const tapMoved = ({ evt }: KonvaEventObject<TouchEvent>) => {
    const touch = evt.changedTouches?.[0];
    return (
      !!touch &&
      hasExceededTapMoveThreshold({
        current: { x: touch.clientX, y: touch.clientY },
        start: lineTouchStart.current,
        thresholdPx: MOBILE_TAP_MOVE_THRESHOLD_PX,
      })
    );
  };
  // Tapping selects a waypoint, only a selected one can be dragged.
  // Konva reports the topmost handle, so pick the closest one ourselves.
  const touchedWaypoint = (
    stage: KonvaStage | null,
    touch: Touch | undefined,
    index: number
  ) => {
    if (!stage || !touch) return index;
    const pointer = clientToStagePoint(stage, {
      x: touch.clientX,
      y: touch.clientY,
    });
    const scale = stage.scaleX();
    const picked =
      nearestTouchWaypoint(
        path.points,
        { x: pointer.x * scale, y: pointer.y * scale },
        designPpm * scale
      ) ?? index;
    return activeIndex !== null &&
      coincidentWaypoints(path.points, picked).includes(activeIndex)
      ? activeIndex
      : picked;
  };
  const pickWaypoint = (event: KonvaEventObject<TouchEvent>, index: number) => {
    if (tapMoved(event)) return;
    const picked = touchedWaypoint(
      event.target.getStage(),
      event.evt.changedTouches?.[0],
      index
    );
    if (picked === activeIndex) return;
    setSelection([path.id]);
    setSegmentSelection(null);
    setVertexSel({ shapeId: path.id, idx: picked });
  };
  const handlePointerDown =
    (
      handle: PolylinePoint,
      handleIndex: number,
      leadIn?: PolylineShape["leadIn"]
    ) =>
    (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
      let point = handle,
        index = handleIndex;
      if ("touches" in event.evt && event.evt.touches.length !== 1) return;
      if ("button" in event.evt && event.evt.button !== 0) return;
      const isTouch = isTouchLikeEvent(event.evt);
      if (isMobile && isTouch && !leadIn) {
        const touch = (event.evt as TouchEvent).touches[0];
        lineTouchStart.current = { x: touch.clientX, y: touch.clientY };
        index = touchedWaypoint(event.target.getStage(), touch, handleIndex);
        if (index !== activeIndex) return;
        point = path.points[index];
      }
      event.cancelBubble = true;
      if (isMobile && !isTouch) return;
      if (isTouch)
        onTouchInterrupted(event.evt as TouchEvent, () =>
          stopWaypointDrag(false)
        );
      setTarget(null);
      setSelection([path.id]);
      setVertexSel(leadIn ? null : { shapeId: path.id, idx: index });
      if (leadIn) setSegmentSelection(null);
      const stage = event.target.getStage();
      if (!stage) return;
      const nativeEvent = event.evt;
      const isTouchStart = isTouchLikeEvent(nativeEvent);
      const client = isTouchStart
        ? {
            x: nativeEvent.touches[0]?.clientX ?? 0,
            y: nativeEvent.touches[0]?.clientY ?? 0,
          }
        : {
            x: nativeEvent.clientX,
            y: nativeEvent.clientY,
          };
      startWaypointDrag({
        client,
        index,
        leadIn,
        pointPx: { x: point.x * designPpm, y: point.y * designPpm },
        snapEnabled:
          snapEnabled &&
          !(nativeEvent.altKey || nativeEvent.metaKey || nativeEvent.shiftKey),
        stage,
        touchIdentifier: isTouchStart
          ? (nativeEvent.touches[0]?.identifier ?? null)
          : null,
      });
    };

  const startHit = useMemo(
    () =>
      canSelectPath && !isSelected && path.leadIn
        ? getLeadIn(path)?.samples.flatMap((p) => [
            p.x * designPpm,
            p.y * designPpm,
          ])
        : null,
    [canSelectPath, isSelected, path, designPpm]
  );
  if (!pointsPxMemo.length) return null;
  const displayPts = smoothPx.length >= 4 ? smoothPx : pointsPxMemo;

  return (
    <>
      {startHit && (
        <Line
          points={startHit}
          stroke="transparent"
          hitStrokeWidth={(isMobile ? 32 : 16) / Math.max(viewportScale, 0.1)}
          onMouseDown={
            isMobile
              ? undefined
              : (e) => {
                  if (e.evt.button === 0) handlePathSelect(e);
                }
          }
          onTap={handlePathSelect}
        />
      )}
      {canSelectPath && (
        <Line
          points={displayPts}
          stroke="#000000"
          strokeWidth={selectionStrokePx}
          name="race-line-segment"
          hitStrokeWidth={selectionStrokePx}
          opacity={0.001}
          lineCap="round"
          lineJoin="round"
          onMouseDown={
            isMobile
              ? undefined
              : (event) => {
                  if (event.evt.button === 0) {
                    const hit = insertionAt(event);
                    if (hit) pull(event, hit, event.evt);
                  }
                  down.current = target
                    ? { x: event.evt.clientX, y: event.evt.clientY }
                    : null;
                  handlePathSelect(event);
                }
          }
          onMouseMove={(event) => {
            if (!event.evt.buttons) setTarget(insertionAt(event));
          }}
          onMouseLeave={() => {
            down.current = null;
            setTarget(null);
          }}
          onMouseUp={
            isMobile
              ? undefined
              : (event) => {
                  if (event.evt.button !== 0) return;
                  if (waypointDragSessionRef.current?.hasMoved) return;
                  const start = down.current;
                  down.current = null;
                  if (
                    target &&
                    start &&
                    Math.hypot(
                      event.evt.clientX - start.x,
                      event.evt.clientY - start.y
                    ) < 5
                  ) {
                    event.cancelBubble = true;
                    insert(target);
                    return;
                  }
                  handleSegmentSelection(event);
                }
          }
          onTouchStart={({ evt }) => {
            suppressLineTap.current = evt.touches.length !== 1;
            const touch = evt.touches[0];
            lineTouchStart.current = touch
              ? { x: touch.clientX, y: touch.clientY }
              : null;
          }}
          onTouchMove={({ evt }) => {
            const start = lineTouchStart.current,
              touch = evt.touches[0];
            if (
              !touch ||
              evt.touches.length !== 1 ||
              hasExceededTapMoveThreshold({
                current: { x: touch.clientX, y: touch.clientY },
                start,
                thresholdPx: MOBILE_TAP_MOVE_THRESHOLD_PX,
              })
            )
              suppressLineTap.current = true;
          }}
          onTap={(event) => {
            event.cancelBubble = true;
            if (!suppressLineTap.current) handleSegmentSelection(event);
          }}
          onContextMenu={handlePathContextMenu}
        />
      )}
      {isSelected && (
        <Line
          points={displayPts}
          stroke="#3b82f6"
          strokeWidth={strokePx + 4 * handleScale}
          lineCap="round"
          lineJoin="round"
          opacity={0.3}
          listening={false}
        />
      )}
      {before &&
        getPolylineSmoothSegmentPointsPx(path, designPpm).map((seg, i) =>
          before[i] &&
          seg.some(
            (x, j) => Math.abs(x - before[i][j]) * viewportScale > 0.5
          ) ? (
            <Group key={i} listening={false}>
              <Line
                points={before[i]}
                stroke="#8155bf"
                dash={[5 / viewportScale, 4 / viewportScale]}
                strokeWidth={1.6 / viewportScale}
              />
              <Line
                points={seg}
                stroke="#9246ef"
                opacity={0.24}
                strokeWidth={strokePx + 10 / viewportScale}
              />
            </Group>
          ) : null
        )}
      <HeightRaceLine
        path={path}
        ppm={designPpm}
        viewportScale={viewportScale}
      />
      {passage && (
        <Group listening={false}>
          {passage.legs.map((leg) => (
            <Line
              key={leg}
              points={getPolylineSmoothSegmentPointsPx(path, designPpm)[leg]}
              lineCap="round"
              lineJoin="round"
              stroke="#1e93db"
              strokeWidth={5 * handleScale}
            />
          ))}
          <Group
            x={m2px(passage.position.x, designPpm)}
            y={m2px(passage.position.y, designPpm)}
            scaleX={handleScale}
            scaleY={handleScale}
            rotation={passage.angle}
          >
            <Line
              points={[-6, -7, 7, 0, -6, 7, -3, 0]}
              closed
              fill="#1e93db"
              stroke="white"
              strokeWidth={1.5}
              lineJoin="round"
            />
          </Group>
        </Group>
      )}
      {canSelectPath &&
        isSelected &&
        path.leadIn?.points.slice(1, -1).map((point, i) => {
          const downOnLead = handlePointerDown(point, i + 1, path.leadIn);
          return (
            <Group
              key={"lead-" + i}
              x={point.x * designPpm}
              y={point.y * designPpm}
              scaleX={handleScale}
              scaleY={handleScale}
              onMouseDown={downOnLead}
              onTouchStart={downOnLead}
              onTap={(e) => {
                e.cancelBubble = true;
              }}
            >
              <Circle radius={isMobile ? 22 : 10} fill="transparent" />
              <Circle
                radius={5}
                fill="white"
                stroke="#475569"
                strokeWidth={2}
                listening={false}
              />
            </Group>
          );
        })}
      {canSelectPath && !isMobile && target && (
        <Group
          listening={false}
          x={target.point.x * designPpm}
          y={target.point.y * designPpm}
          scaleX={handleScale}
          scaleY={handleScale}
        >
          <Circle radius={9} stroke="#fff" fill="#2465f5" strokeWidth={1.5} />
          <Line stroke="#fff" strokeWidth={1.6} points={[-5, 0, 5, 0]} />
          <Line stroke="#fff" strokeWidth={1.6} points={[0, -5, 0, 5]} />
        </Group>
      )}
      {canSelectPath &&
        isMobile &&
        selectedSegmentIndex !== null &&
        selectedSegmentPoint &&
        isSelected &&
        !path.points.some(
          (p) =>
            Math.hypot(
              p.x - selectedSegmentPoint.x,
              p.y - selectedSegmentPoint.y
            ) *
              designPpm *
              viewportScale <=
            22
        ) && (
          <Group
            x={m2px(selectedSegmentPoint.x, designPpm)}
            y={m2px(selectedSegmentPoint.y, designPpm)}
            scaleX={handleScale}
            scaleY={handleScale}
            onTouchStart={(event) => {
              suppressLineTap.current = event.evt.touches.length !== 1;
              if (suppressLineTap.current) return;
              event.cancelBubble = true;
              const hit = nearestRaceLinePoint(
                path,
                selectedSegmentPoint,
                selectedSegmentIndex
              );
              if (hit) pull(event, hit, event.evt.touches[0]);
            }}
            onTap={(event) => {
              event.cancelBubble = true;
              if (suppressLineTap.current) return;
              const hit = nearestRaceLinePoint(
                path,
                selectedSegmentPoint,
                selectedSegmentIndex
              );
              if (hit) insert(hit);
            }}
          >
            <Circle
              radius={15}
              hitStrokeWidth={14}
              fill="#2465f5"
              stroke="#fff"
              strokeWidth={2}
            />
            <Line
              listening={false}
              stroke="#fff"
              strokeWidth={2}
              points={[-7, 0, 7, 0]}
            />
            <Line
              listening={false}
              stroke="#fff"
              strokeWidth={2}
              points={[0, -7, 0, 7]}
            />
          </Group>
        )}
      {canSelectPath &&
        path.points.map((point, index) => {
          const x = m2px(point.x, designPpm);
          const y = m2px(point.y, designPpm);

          const active =
            effectiveVertexSel &&
            effectiveVertexSel.shapeId === path.id &&
            effectiveVertexSel.idx === index;
          const tint = active ? "#2465f5" : palette(point.z ?? 0);
          const hovered =
            hoveredWaypoint?.shapeId === path.id &&
            hoveredWaypoint.idx === index;

          const downOnPoint = handlePointerDown(point, index);
          return (
            <Group
              key={`${path.id}-vh-${index}`}
              x={x}
              y={y}
              scaleX={handleScale}
              scaleY={handleScale}
              onMouseDown={downOnPoint}
              onTouchStart={downOnPoint}
              name={isMobile ? PAN_THROUGH : undefined}
              onTap={(event) => {
                event.cancelBubble = true;
                if (isMobile) pickWaypoint(event, index);
              }}
            >
              <Circle
                radius={isMobile ? MOBILE_WAYPOINT_RADIUS_PX : 11}
                fill="#000000"
                opacity={0.001}
              />
              {isMobile && !isSelected ? null : isTurn(point) ? (
                <Rect
                  rotation={45}
                  width={10}
                  height={10}
                  offsetX={5}
                  offsetY={5}
                  fill={active ? "#2465f5" : "white"}
                  stroke={active ? "white" : "#2465f5"}
                  strokeWidth={2}
                  listening={false}
                />
              ) : (
                <Circle
                  radius={active || hovered ? 6 : 4}
                  shadowColor={active ? tint : undefined}
                  shadowBlur={active ? 10 : 0}
                  fill={active ? tint : "#fff"}
                  stroke={active ? "#fff" : tint}
                  strokeWidth={hovered ? 2.5 : 2}
                  listening={!isMobile}
                />
              )}
            </Group>
          );
        })}
    </>
  );
}
