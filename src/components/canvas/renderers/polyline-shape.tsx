import { deriveTurns, isTurn } from "@/lib/track/turns";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement } from "@/lib/track/units";
import { useEditor } from "@/store/editor";
import {
  nearestRaceLinePoint,
  snapOpeningHeight,
  type Insertion,
} from "@/lib/track/race-line-points";
import { raceLinePalette } from "@/lib/track/race-line-color";
import { HeightRaceLine } from "@/components/canvas/renderers/HeightRaceLine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Group, Line, Text, Rect } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { Vector2d } from "konva/lib/types";
import { getPolylineSmoothPointsPx } from "@/lib/track/polyline-derived";
import { isTouchLikeEvent } from "@/lib/canvas/shared";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { m2px, px2m } from "@/lib/track/units";
import type { PolylinePoint, PolylineShape } from "@/lib/types";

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
  viewportScale: number;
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
  viewportScale,
}: PolylineShapeContentProps) {
  const waypointDragSessionRef = useRef<{
    cleanup: (() => void) | null;
    hasMoved: boolean;
    idx: number;
    initialClient: { x: number; y: number };
    initialPointPx: Vector2d;
    lastResolved: Vector2d;
    latestClient: { x: number; y: number } | null;
    offset: Vector2d;
    sourcePoints: PolylinePoint[];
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
  const waypointRadius = Math.max(4, m2px(0.08, designPpm));
  const waypointDesktopHitRadius = Math.max(10, waypointRadius * 2.35);
  const waypointTouchRadius = isMobile
    ? Math.max(22, waypointRadius * 3.6)
    : waypointRadius;
  const buildPreviewPoints = useCallback(
    (points: PolylinePoint[], index: number, resolved: Vector2d) =>
      points.map((candidate, candidateIndex) =>
        candidateIndex === index
          ? {
              ...candidate,
              x: px2m(resolved.x, designPpm),
              y: px2m(resolved.y, designPpm),
            }
          : candidate
      ),
    [designPpm]
  );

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
    const points = buildPreviewPoints(
      session.sourcePoints,
      session.idx,
      resolved
    );
    const editor = useEditor.getState();
    const snap = dragSnapRef.current
      ? snapOpeningHeight(
          points[session.idx],
          Object.values(editor.track.design.shapeById)
        )
      : null;
    if (snap) points[session.idx].z = snap.z;
    editor.setLiveShapePatch(path.id, { kind: "polyline", points });
  }, [
    buildPreviewPoints,
    clientToStagePoint,
    dragSnapRef,
    path.id,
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
    }: {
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
        sourcePoints: path.points.map((point) => ({ ...point })),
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

      const handleMouseUp = () => {
        stopWaypointDrag(true);
      };

      const handleTouchMove = (event: TouchEvent) => {
        const session = waypointDragSessionRef.current;
        if (!session) return;
        if (event.touches.length !== 1) {
          stopWaypointDrag(true);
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
      path.points,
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

  const [target, setTarget] = useState<Insertion | null>(null);
  const timer = useRef<number | null>(null);
  const inserted = useRef(false);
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

  const { unitSystem } = useMeasurementUnitSystem();
  const turn = useMemo(
    () =>
      effectiveVertexSel?.shapeId === path.id &&
      path.points[effectiveVertexSel.idx] &&
      isTurn(path.points[effectiveVertexSel.idx])
        ? deriveTurns(path.points, path.closed)[effectiveVertexSel.idx]
        : null,
    [path, effectiveVertexSel]
  );
  if (!pointsPxMemo.length) return null;

  const palette = raceLinePalette(path);
  const canSelectPath = allowInteraction && !path.locked;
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
            event.cancelBubble = true;
            cancelHold();
            window.addEventListener("touchend", cancelHold, {
              once: true,
              capture: true,
            });
            timer.current = window.setTimeout(() => {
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
          strokeWidth={strokePx + 4}
          lineCap="round"
          lineJoin="round"
          opacity={0.3}
          listening={false}
        />
      )}
      <HeightRaceLine
        path={path}
        ppm={designPpm}
        viewportScale={viewportScale}
      />
      {canSelectPath && target && (
        <Group
          listening={false}
          x={target.point.x * designPpm}
          y={target.point.y * designPpm}
          scaleX={1 / viewportScale}
          scaleY={1 / viewportScale}
        >
          <Circle
            radius={10}
            stroke="#fff"
            fill="#172033"
            dash={[3, 2]}
            strokeWidth={1.5}
          />
          <Line stroke="#fff" strokeWidth={1.6} points={[-5, 0, 5, 0]} />
          <Line stroke="#fff" strokeWidth={1.6} points={[0, -5, 0, 5]} />
        </Group>
      )}
      {canSelectPath &&
        isMobile &&
        selectedSegmentIndex !== null &&
        selectedSegmentPoint &&
        (() => {
          const mx = m2px(selectedSegmentPoint.x, designPpm);
          const my = m2px(selectedSegmentPoint.y, designPpm);
          return (
            <Group listening={false}>
              <Circle
                x={mx}
                y={my}
                radius={Math.max(9, waypointRadius * 2.2)}
                fill="#3b82f6"
                opacity={0.18}
              />
              <Circle
                x={mx}
                y={my}
                radius={Math.max(5.5, waypointRadius * 1.2)}
                fill="#ffffff"
                stroke="#3b82f6"
                strokeWidth={1.5}
                opacity={0.96}
              />
            </Group>
          );
        })()}
      {canSelectPath && turn && (
        <Group listening={false}>
          <Circle
            x={turn.center.x * designPpm}
            y={turn.center.y * designPpm}
            radius={turn.radius * designPpm}
            stroke="#8b5cf6"
            dash={[5 / viewportScale, 4 / viewportScale]}
            strokeWidth={1.5 / viewportScale}
          />
          <Line
            stroke="#8b5cf6"
            strokeWidth={1.5 / viewportScale}
            points={[
              turn.center.x * designPpm,
              turn.center.y * designPpm,
              turn.exit[0].x * designPpm,
              turn.exit[0].y * designPpm,
            ]}
          />
          {[turn.center, turn.entry[0], turn.exit[turn.exit.length - 1]].map(
            (p, i) => (
              <Circle
                key={i}
                x={p.x * designPpm}
                y={p.y * designPpm}
                radius={3 / viewportScale}
                fill="#8b5cf6"
                stroke="white"
                strokeWidth={1 / viewportScale}
              />
            )
          )}
          <Group
            x={turn.center.x * designPpm}
            y={turn.center.y * designPpm}
            scaleX={1 / viewportScale}
            scaleY={1 / viewportScale}
          >
            <Rect
              x={7}
              y={-10}
              width={66}
              height={20}
              cornerRadius={5}
              fill="#172033"
            />
            <Text
              x={7}
              y={-6}
              width={66}
              align="center"
              fontSize={12}
              fill="white"
              text={
                "R " +
                formatMeasurement(turn.radius, unitSystem, { precision: 1 })
              }
            />
          </Group>
        </Group>
      )}
      {canSelectPath &&
        path.points.map((point, index) => {
          const x = m2px(point.x, designPpm);
          const y = m2px(point.y, designPpm);
          const tint = palette(point.z ?? 0);
          const active =
            effectiveVertexSel &&
            effectiveVertexSel.shapeId === path.id &&
            effectiveVertexSel.idx === index;
          const hovered =
            hoveredWaypoint?.shapeId === path.id &&
            hoveredWaypoint.idx === index;

          const handlePointerDown = (
            event: KonvaEventObject<MouseEvent | TouchEvent>
          ) => {
            event.cancelBubble = true;
            setTarget(null);
            setSelection([path.id]);
            setVertexSel({ shapeId: path.id, idx: index });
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
              pointPx: { x, y },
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
              x={isMobile ? x : 0}
              y={isMobile ? y : 0}
              onMouseDown={handlePointerDown}
              onTouchStart={handlePointerDown}
              onTap={(event) => {
                event.cancelBubble = true;
              }}
            >
              {(isMobile || allowInteraction) && (
                <Circle
                  x={isMobile ? 0 : x}
                  y={isMobile ? 0 : y}
                  radius={
                    isMobile ? waypointTouchRadius : waypointDesktopHitRadius
                  }
                  fill="#000000"
                  opacity={0.001}
                />
              )}
              {isTurn(point) ? (
                <Rect
                  x={isMobile ? 0 : x}
                  y={isMobile ? 0 : y}
                  rotation={45}
                  width={10 / viewportScale}
                  height={10 / viewportScale}
                  offsetX={5 / viewportScale}
                  offsetY={5 / viewportScale}
                  fill={active ? "#8b5cf6" : "white"}
                  stroke={active ? "white" : "#8b5cf6"}
                  strokeWidth={2 / viewportScale}
                  listening={false}
                />
              ) : (
                <Circle
                  x={isMobile ? 0 : x}
                  y={isMobile ? 0 : y}
                  radius={hovered ? waypointRadius * 1.6 : waypointRadius}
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
