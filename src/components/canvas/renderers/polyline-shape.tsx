import { onTouchInterrupted } from "@/components/canvas/editor/viewport-touch";
import { prepareFlow } from "@/lib/track/flow-edit";
import { isTurn } from "@/lib/track/turns";
import { useEditor } from "@/store/editor";
import {
  nearestRaceLinePoint,
  nearestTouchWaypoint,
  coincidentWaypoints,
  passageAt,
  MOBILE_WAYPOINT_RADIUS_PX,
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
    flow: ReturnType<typeof prepareFlow>;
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
  const inserted = useRef(false);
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
    if (session.pull) {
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
      inserted.current = true;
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

    const isSnapping =
      Math.abs(rawPosition.x - resolved.x) > 0.5 ||
      Math.abs(rawPosition.y - resolved.y) > 0.5;
    setDragSnapPreview(isSnapping ? resolved : null);
    const points = session.flow.apply(
      (resolved.x - session.initialPointPx.x) / designPpm,
      (resolved.y - session.initialPointPx.y) / designPpm
    );
    const editor = useEditor.getState();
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
      const editor = useEditor.getState();
      const patch = editor.ui.liveShapePatches[path.id];
      editor.clearLiveShapePatch(path.id);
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
    }: {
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
        flow: prepareFlow(path, index, hit ? "line" : "point", hit?.point),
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
      window.addEventListener("touchmove", handleTouchMove, { passive: false });
      window.addEventListener("touchend", handleTouchEnd);
      window.addEventListener("touchcancel", handleTouchCancel);

      const session = waypointDragSessionRef.current;
      if (session) {
        session.cleanup = () => {
          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("mouseup", handleMouseUp);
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

  const timer = useRef<number | null>(null);
  const down = useRef<Vector2d | null>(null);
  const cancelHold = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => cancelHold, [cancelHold, path]);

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
          stage.scaleX() <
        10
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
  if (!pointsPxMemo.length) return null;

  const palette = raceLinePalette(path);
  const canSelectPath = allowInteraction && !path.locked;
  const passage =
    isMobile &&
    canSelectPath &&
    effectiveVertexSel?.shapeId === path.id &&
    coincidentWaypoints(path.points, effectiveVertexSel.idx).length > 1
      ? passageAt(path, effectiveVertexSel.idx)
      : null;
  const displayPts = smoothPx.length >= 4 ? smoothPx : pointsPxMemo;

  return (
    <>
      {canSelectPath && (
        <Line
          points={displayPts}
          stroke="#000000"
          strokeWidth={selectionStrokePx}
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
          onTouchStart={(event) => {
            inserted.current = false;
            if (event.evt.touches.length !== 1) {
              cancelHold();
              return;
            }
            const hit = insertionAt(event);
            if (!hit) return;
            // Keep the point editor mounted until a segment tap is confirmed.
            if (effectiveVertexSel?.shapeId === path.id)
              event.cancelBubble = true;
            else handlePathSelect(event);
            cancelHold();
            pull(event, hit, event.evt.touches[0]);
            onTouchInterrupted(event.evt, () => {
              cancelHold();
              stopWaypointDrag(false);
            });
            window.addEventListener("touchend", cancelHold, {
              once: true,
              capture: true,
            });
            timer.current = window.setTimeout(() => {
              if (waypointDragSessionRef.current?.hasMoved) return;
              stopWaypointDrag(false);
              inserted.current = true;
              insert(hit);
            }, 480);
          }}
          onTouchMove={cancelHold}
          onTouchCancel={cancelHold}
          onTouchEnd={cancelHold}
          onTap={(event) => {
            if (inserted.current) {
              event.cancelBubble = true;
              inserted.current = false;
              return;
            }
            handleSegmentSelection(event);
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
              stroke="#7437df"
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
              fill="#7437df"
              stroke="white"
              strokeWidth={1.5}
              lineJoin="round"
            />
          </Group>
        </Group>
      )}
      {canSelectPath && target && (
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
        selectedSegmentPoint && (
          <Group
            listening={false}
            x={m2px(selectedSegmentPoint.x, designPpm)}
            y={m2px(selectedSegmentPoint.y, designPpm)}
            scaleX={handleScale}
            scaleY={handleScale}
          >
            <Circle radius={9} fill="#3b82f6" opacity={0.18} />
            <Circle
              radius={5.5}
              fill="#ffffff"
              stroke="#3b82f6"
              strokeWidth={1.5}
              opacity={0.96}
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

          const handlePointerDown = (
            event: KonvaEventObject<MouseEvent | TouchEvent>
          ) => {
            if ("button" in event.evt && event.evt.button !== 0) return;
            event.cancelBubble = true;
            setTarget(null);
            const stage = event.target.getStage();
            if (!stage) return;
            const nativeEvent = event.evt;
            const isTouchStart = isTouchLikeEvent(nativeEvent);
            if (isTouchStart && nativeEvent.touches.length !== 1) return;
            const client = isTouchStart
              ? {
                  x: nativeEvent.touches[0]?.clientX ?? 0,
                  y: nativeEvent.touches[0]?.clientY ?? 0,
                }
              : {
                  x: nativeEvent.clientX,
                  y: nativeEvent.clientY,
                };
            let picked = index;
            if (isTouchStart) {
              const pointer = clientToStagePoint(stage, client);
              const scale = stage.scaleX();
              picked =
                nearestTouchWaypoint(
                  path.points,
                  { x: pointer.x * scale, y: pointer.y * scale },
                  designPpm * scale
                ) ?? index;
            }
            const candidates = isTouchStart
              ? coincidentWaypoints(path.points, picked)
              : [];
            const previous =
              effectiveVertexSel?.shapeId === path.id
                ? effectiveVertexSel.idx
                : -1;
            const ambiguous = candidates.length > 1;
            if (ambiguous && candidates.includes(previous)) picked = previous;
            setSelection([path.id]);
            setVertexSel({ shapeId: path.id, idx: picked });
            if (isTouchStart)
              onTouchInterrupted(nativeEvent, () => {
                stopWaypointDrag(false);
                // The first finger of a pinch may have landed on another point.
                if (previous >= 0 && previous !== picked)
                  setVertexSel({ shapeId: path.id, idx: previous });
              });
            // The first touch at a crossing exposes both visits before a drag.
            if (ambiguous && !candidates.includes(previous)) return;
            const selected = path.points[picked];
            startWaypointDrag({
              client,
              index: picked,
              pointPx: {
                x: m2px(selected.x, designPpm),
                y: m2px(selected.y, designPpm),
              },
              snapEnabled:
                snapEnabled &&
                !(
                  nativeEvent.altKey ||
                  nativeEvent.metaKey ||
                  nativeEvent.shiftKey
                ),
              stage,
              touchIdentifier: isTouchStart
                ? (nativeEvent.touches[0]?.identifier ?? null)
                : null,
            });
          };

          return (
            <Group
              key={`${path.id}-vh-${index}`}
              x={x}
              y={y}
              scaleX={handleScale}
              scaleY={handleScale}
              onMouseDown={isMobile ? undefined : handlePointerDown}
              onTouchStart={handlePointerDown}
              onTap={(event) => {
                event.cancelBubble = true;
              }}
            >
              <Circle
                radius={isMobile ? MOBILE_WAYPOINT_RADIUS_PX : 11}
                fill="#000000"
                opacity={0.001}
              />
              {isTurn(point) ? (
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
