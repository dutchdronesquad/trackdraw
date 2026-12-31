import {
  interruptedDrag,
  onTouchInterrupted,
} from "@/components/canvas/editor/viewport-touch";
import { memo, useEffect, useRef } from "react";
import { Group, Rect } from "react-konva";
import type { Group as KonvaGroup } from "konva/lib/Group";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Vector2d } from "konva/lib/types";
import { m2px, px2m } from "@/lib/track/units";
import {
  getMobileTouchTargetMinScreenPx,
  getShapeCanvasRenderRotationOffset,
} from "@/lib/track/items/registry";
import { useEditor } from "@/store/editor";
import type { PolylinePoint, Shape } from "@/lib/types";
import {
  renderLockedIndicator,
  LockedPathSelectBadge,
  renderHoverIndicator,
  renderShape2D,
} from "./shape2d";
import { FrameGateSizeTag } from "./shape2d/frame-gate-label";
import { TunnelSizeTag } from "./shape2d/tunnel-label";
import { PolylineShapeContent } from "./polyline-shape";
import { getShapeLocalBounds } from "./shape-bounds";

export interface TrackShapeNodeProps {
  allowInteraction: boolean;
  contentDragActiveRef: React.RefObject<boolean>;
  designPpm: number;
  dragBound: (pos: Vector2d) => Vector2d;
  dragSnapRef: React.RefObject<boolean>;
  effectiveVertexSel: { shapeId: string; idx: number } | null;
  hoveredWaypoint: { shapeId: string; idx: number } | null;
  tagClearance?: number;
  viewportScale: number;
  selectedSegmentIndex: number | null;
  selectedSegmentPoint: { x: number; y: number } | null;
  isDark: boolean;
  isHovered: boolean;
  isMobile: boolean;
  mobileMultiSelectEnabled?: boolean;
  isSelected: boolean;
  selectionCount: number;
  groupDragOffsetPx?: { x: number; y: number } | null;
  onMobileMultiSelectStart?: (shapeId: string) => void;
  onSelectOnly: (shapeId: string) => void;
  onToggleSelection: (shapeId: string) => void;
  onShapeContextMenu?: (
    shape: Shape,
    options?: { segmentIndex?: number | null }
  ) => void;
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
  shape: Shape;
  shapeRef: (node: KonvaGroup | null) => void;
  snapEnabled: boolean;
  syncSplitView?: boolean;
  resolveShapeDragPosition: (
    pos: Vector2d,
    snapEnabled: boolean,
    draggedShapeId: string
  ) => Vector2d;
  resolveWaypointDragPosition: (
    pos: Vector2d,
    snapEnabled: boolean,
    sourcePathId?: string
  ) => Vector2d;
  setPolylinePoints: (id: string, points: PolylinePoint[]) => void;
  updateShape: (id: string, patch: Partial<Shape>) => void;
}

function sameOffset(
  a: { x: number; y: number } | null | undefined,
  b: { x: number; y: number } | null | undefined
) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001;
}

function samePoint(
  a: { x: number; y: number } | null | undefined,
  b: { x: number; y: number } | null | undefined
) {
  return sameOffset(a, b);
}

function TrackShapeNodeComponent({
  allowInteraction,
  contentDragActiveRef,
  designPpm,
  dragBound,
  dragSnapRef,
  effectiveVertexSel,
  hoveredWaypoint,
  tagClearance,
  viewportScale,
  selectedSegmentIndex,
  selectedSegmentPoint,
  isDark,
  isHovered,
  isMobile,
  mobileMultiSelectEnabled = false,
  isSelected,
  selectionCount,
  groupDragOffsetPx,
  onMobileMultiSelectStart,
  onSelectOnly,
  onToggleSelection,
  onShapeContextMenu,
  setSelection,
  setDragSnapPreview,
  setSegmentSelection,
  setVertexSel,
  shape,
  shapeRef,
  snapEnabled,
  syncSplitView = false,
  resolveShapeDragPosition,
  resolveWaypointDragPosition,
  setPolylinePoints,
  updateShape,
}: TrackShapeNodeProps) {
  const getDragPatch = (position: Vector2d): Partial<Shape> => {
    const x = px2m(position.x, designPpm);
    const y = px2m(position.y, designPpm);
    return shape.kind === "polyline"
      ? {
          points: shape.points.map((point) => ({
            ...point,
            x: point.x + x,
            y: point.y + y,
          })),
        }
      : { x, y };
  };
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const dragTriggeredRef = useRef(false);
  const hasDragPreviewRef = useRef(false);
  const clearDragPreview = () => {
    if (!hasDragPreviewRef.current) return;
    hasDragPreviewRef.current = false;
    useEditor.getState().clearLiveShapePatch(shape.id);
  };
  const selected = isSelected;
  const highlighted = isSelected || isHovered;
  const touchBounds =
    isMobile && shape.kind !== "polyline"
      ? getShapeLocalBounds(shape, designPpm)
      : null;
  const touchTargetMinScreenPx = Math.max(
    52,
    getMobileTouchTargetMinScreenPx(shape)
  );
  const touchTargetMinCanvasPx =
    touchTargetMinScreenPx / Math.max(viewportScale, 0.1);
  const touchTargetRect = touchBounds
    ? {
        x:
          touchBounds.x -
          Math.max(0, touchTargetMinCanvasPx - touchBounds.width) / 2,
        y:
          touchBounds.y -
          Math.max(0, touchTargetMinCanvasPx - touchBounds.height) / 2,
        width: Math.max(touchBounds.width, touchTargetMinCanvasPx),
        height: Math.max(touchBounds.height, touchTargetMinCanvasPx),
      }
    : null;

  const handleDragStart = (event: KonvaEventObject<DragEvent>) => {
    contentDragActiveRef.current = true;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    dragTriggeredRef.current = false;
    dragSnapRef.current =
      snapEnabled &&
      !(event.evt.altKey || event.evt.metaKey || event.evt.shiftKey);
    setDragSnapPreview(null);
  };

  const handleDragMove = (event: KonvaEventObject<DragEvent>) => {
    dragTriggeredRef.current = true;
    const current = event.currentTarget.position();
    const resolved = resolveShapeDragPosition(
      current,
      dragSnapRef.current,
      shape.id
    );
    const isSnapping =
      Math.abs(current.x - resolved.x) > 0.5 ||
      Math.abs(current.y - resolved.y) > 0.5;
    setDragSnapPreview(isSnapping ? resolved : null);
    if (syncSplitView) {
      // The 2D canvas shows the unsnapped position and a separate snap marker.
      hasDragPreviewRef.current = true;
      useEditor.getState().setLiveShapePatch(shape.id, getDragPatch(current));
    }
  };

  const handleDragEnd = (event: KonvaEventObject<DragEvent>) => {
    if (interruptedDrag(event.evt)) {
      event.currentTarget.position({
        x: m2px(shape.x, designPpm),
        y: m2px(shape.y, designPpm),
      });
      handleDragCancel();
      return;
    }
    contentDragActiveRef.current = false;
    const resolved = resolveShapeDragPosition(
      event.currentTarget.position(),
      dragSnapRef.current,
      shape.id
    );
    setDragSnapPreview(null);
    const patch = getDragPatch(resolved);
    if ("points" in patch && patch.points) {
      event.currentTarget.position({ x: 0, y: 0 });
      setPolylinePoints(shape.id, patch.points);
    } else {
      event.currentTarget.position(resolved);
      updateShape(shape.id, patch);
    }
    clearDragPreview();
  };

  const handleDragCancel = () => {
    contentDragActiveRef.current = false;
    setDragSnapPreview(null);
    clearDragPreview();
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      clearLongPress();
      contentDragActiveRef.current = false;
      setDragSnapPreview(null);
    },
    [contentDragActiveRef, setDragSnapPreview]
  );

  const renderRotation =
    shape.rotation + getShapeCanvasRenderRotationOffset(shape);

  useEffect(() => {
    if (!syncSplitView) return;
    return () => {
      if (!hasDragPreviewRef.current) return;
      hasDragPreviewRef.current = false;
      useEditor.getState().clearLiveShapePatch(shape.id);
    };
  }, [shape.id, syncSplitView]);

  return (
    <Group
      key={shape.id}
      name={shape.kind === "polyline" ? "race-line" : undefined}
      ref={shapeRef}
      x={
        m2px(shape.kind === "polyline" ? 0 : shape.x, designPpm) +
        (groupDragOffsetPx?.x ?? 0)
      }
      y={
        m2px(shape.kind === "polyline" ? 0 : shape.y, designPpm) +
        (groupDragOffsetPx?.y ?? 0)
      }
      rotation={renderRotation}
      draggable={
        allowInteraction &&
        !shape.locked &&
        !(isMobile && shape.kind === "polyline") &&
        !(selected && selectionCount > 1) &&
        (!isMobile ||
          !mobileMultiSelectEnabled ||
          (mobileMultiSelectEnabled && selected))
      }
      dragBoundFunc={dragBound}
      listening={allowInteraction}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      onMouseDown={(event) => {
        if (!allowInteraction) return;
        event.cancelBubble = true;
        if (isMobile && mobileMultiSelectEnabled) return;
        if (event.evt.shiftKey || event.evt.metaKey || event.evt.ctrlKey) {
          onToggleSelection(shape.id);
        } else if (selected && selectionCount > 1) {
          // Preserve an existing multiselect when starting a drag from within it.
          return;
        } else if (selected && selectionCount === 1) {
          onSelectOnly(shape.id);
          return;
        } else {
          onSelectOnly(shape.id);
        }
      }}
      onTap={(event) => {
        if (!allowInteraction) return;
        event.cancelBubble = true;
        if (longPressTriggeredRef.current) {
          longPressTriggeredRef.current = false;
          return;
        }
        if (dragTriggeredRef.current) {
          dragTriggeredRef.current = false;
          return;
        }
        if (isMobile && mobileMultiSelectEnabled) {
          onToggleSelection(shape.id);
          return;
        }
        if (selected && selectionCount === 1) {
          onSelectOnly(shape.id);
          return;
        }
        onSelectOnly(shape.id);
      }}
      onTouchStart={(event) => {
        dragTriggeredRef.current = false;
        onTouchInterrupted(event.evt, clearLongPress);
        if (
          !allowInteraction ||
          shape.kind === "polyline" ||
          !isMobile ||
          mobileMultiSelectEnabled ||
          !onMobileMultiSelectStart
        ) {
          return;
        }
        clearLongPress();
        longPressTriggeredRef.current = false;
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTriggeredRef.current = true;
          onMobileMultiSelectStart(shape.id);
          clearLongPress();
        }, 320);
      }}
      onTouchMove={() => {
        clearLongPress();
      }}
      onTouchEnd={() => {
        clearLongPress();
      }}
      onContextMenu={(event) => {
        if (!allowInteraction) return;
        event.cancelBubble = true;
        onShapeContextMenu?.(shape);
      }}
    >
      <Group opacity={shape.locked ? (highlighted ? 0.78 : 0.58) : 1}>
        {isHovered && !selected && renderHoverIndicator(shape, designPpm)}
        {touchTargetRect && (
          <Rect
            x={touchTargetRect.x}
            y={touchTargetRect.y}
            width={touchTargetRect.width}
            height={touchTargetRect.height}
            fill="#000000"
            opacity={0.001}
          />
        )}
        {renderShape2D(shape, highlighted, designPpm)}
        {shape.kind === "gate" && shape.frameProfile && (
          <FrameGateSizeTag
            clearance={tagClearance}
            viewportScale={viewportScale}
            isDark={isDark}
            ppm={designPpm}
            rotation={renderRotation}
            shape={shape}
          />
        )}
        {shape.kind === "tunnel" && (
          <TunnelSizeTag
            clearance={tagClearance}
            viewportScale={viewportScale}
            isDark={isDark}
            ppm={designPpm}
            rotation={renderRotation}
            shape={shape}
          />
        )}
        {shape.kind === "polyline" && (
          <PolylineShapeContent
            allowInteraction={allowInteraction}
            designPpm={designPpm}
            dragSnapRef={dragSnapRef}
            effectiveVertexSel={effectiveVertexSel}
            hoveredWaypoint={hoveredWaypoint}
            isMobile={isMobile}
            isSelected={selected}
            onPathContextMenu={(segmentIndex) =>
              onShapeContextMenu?.(shape, { segmentIndex })
            }
            path={shape}
            snapEnabled={snapEnabled}
            selectedSegmentIndex={selectedSegmentIndex}
            selectedSegmentPoint={selectedSegmentPoint}
            resolveWaypointDragPosition={resolveWaypointDragPosition}
            setSelection={setSelection}
            setDragSnapPreview={setDragSnapPreview}
            setSegmentSelection={setSegmentSelection}
            setVertexSel={setVertexSel}
            setPolylinePoints={setPolylinePoints}
          />
        )}
      </Group>
      {shape.locked && renderLockedIndicator(shape, highlighted, designPpm)}
      {shape.locked && allowInteraction && (
        <LockedPathSelectBadge shape={shape} ppm={designPpm} />
      )}
    </Group>
  );
}

export const TrackShapeNode = memo(TrackShapeNodeComponent, (prev, next) => {
  const prevVertexActive =
    prev.effectiveVertexSel?.shapeId === prev.shape.id
      ? prev.effectiveVertexSel.idx
      : null;
  const nextVertexActive =
    next.effectiveVertexSel?.shapeId === next.shape.id
      ? next.effectiveVertexSel.idx
      : null;
  const prevHoveredWaypoint =
    prev.hoveredWaypoint?.shapeId === prev.shape.id
      ? prev.hoveredWaypoint.idx
      : null;
  const nextHoveredWaypoint =
    next.hoveredWaypoint?.shapeId === next.shape.id
      ? next.hoveredWaypoint.idx
      : null;

  return (
    prev.allowInteraction === next.allowInteraction &&
    prev.tagClearance === next.tagClearance &&
    prev.designPpm === next.designPpm &&
    prev.isMobile === next.isMobile &&
    (prev.viewportScale === next.viewportScale ||
      (!prev.isMobile &&
        !next.isMobile &&
        prev.shape.kind !== "tunnel" &&
        !(prev.shape.kind === "gate" && prev.shape.frameProfile))) &&
    prev.isDark === next.isDark &&
    prev.isHovered === next.isHovered &&
    prev.mobileMultiSelectEnabled === next.mobileMultiSelectEnabled &&
    prev.isSelected === next.isSelected &&
    prev.snapEnabled === next.snapEnabled &&
    prev.syncSplitView === next.syncSplitView &&
    prev.selectedSegmentIndex === next.selectedSegmentIndex &&
    samePoint(prev.selectedSegmentPoint, next.selectedSegmentPoint) &&
    prev.selectionCount === next.selectionCount &&
    prev.shape === next.shape &&
    prevVertexActive === nextVertexActive &&
    prevHoveredWaypoint === nextHoveredWaypoint &&
    sameOffset(prev.groupDragOffsetPx, next.groupDragOffsetPx)
  );
});
