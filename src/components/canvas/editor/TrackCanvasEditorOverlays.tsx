import { Circle, Group, Layer, Line, Rect, Text } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { FieldOverlayContent } from "@/components/canvas/renderers/field-layer";
import { RotationGuideOverlay } from "@/components/canvas/renderers/rotation-guide";
import { m2px } from "@/lib/track/units";
import type { CursorState, RectLike } from "@/lib/canvas/shared";

interface TrackCanvasEditorOverlaysProps {
  activeTool: string;
  cursor: CursorState | null;
  designPpm: number;
  draftCloseTarget: { x: number; y: number } | null;
  draftPointsPx: number[];
  ghost: {
    x: number;
    y: number;
    label: string;
    radius?: number;
    aligned?: boolean;
  } | null;
  viewportScale: number;
  rightEdge: number;
  bottomEdge: number;
  draftPreviewSmoothPx: number[];
  dragSnapPreview: { x: number; y: number } | null;
  effectiveSelectionFrame: RectLike | null;
  frontLabel: string;
  hoverCell: { x: number; y: number } | null;
  isDark: boolean;
  magneticSnapRadiusPx: number;
  marqueeRect: RectLike | null;
  onRotateStart: (event: KonvaEventObject<MouseEvent | TouchEvent>) => void;
  rotationGuide: {
    angleDeg: number;
    center: { x: number; y: number };
    label: string;
    radius: number;
  } | null;
  showAngleLabel: boolean;
  showFrontLabel: boolean;
  showRotationGuide: boolean;
  snapRadiusMeters: number;
  snapTarget: { x: number; y: number; id: string } | null;
  stepPx: number;
}

export default function TrackCanvasEditorOverlays({
  activeTool,
  cursor,
  designPpm,
  draftCloseTarget,
  draftPointsPx,
  ghost,
  viewportScale,
  rightEdge,
  bottomEdge,
  draftPreviewSmoothPx,
  dragSnapPreview,
  effectiveSelectionFrame,
  frontLabel,
  hoverCell,
  isDark,
  magneticSnapRadiusPx,
  marqueeRect,
  onRotateStart,
  rotationGuide,
  showAngleLabel,
  showFrontLabel,
  showRotationGuide,
  snapRadiusMeters,
  snapTarget,
  stepPx,
}: TrackCanvasEditorOverlaysProps) {
  const scale = 1 / Math.max(0.1, viewportScale);
  const labelWidth = (ghost?.label.length ?? 0) * 7 + 18;
  const lastX = draftPointsPx.at(-2);
  const lastY = draftPointsPx.at(-1);
  return (
    <Layer>
      <Group listening={false}>
        <FieldOverlayContent
          effectiveSelectionFrame={effectiveSelectionFrame}
          hoverCell={hoverCell}
          isDark={isDark}
          marqueeRect={marqueeRect}
          stepPx={stepPx}
        />
      </Group>

      {showRotationGuide ? (
        <RotationGuideOverlay
          frontLabel={frontLabel}
          isDark={isDark}
          onRotateStart={onRotateStart}
          rotationGuide={rotationGuide}
          showAngleLabel={showAngleLabel}
          showFrontLabel={showFrontLabel}
        />
      ) : null}

      {dragSnapPreview ? (
        <Group listening={false}>
          <Circle
            x={dragSnapPreview.x}
            y={dragSnapPreview.y}
            radius={Math.max(11, magneticSnapRadiusPx + 1)}
            fill={isDark ? "#7dd3fc14" : "#0ea5e910"}
            strokeEnabled={false}
            opacity={0.24}
          />
          <Circle
            x={dragSnapPreview.x}
            y={dragSnapPreview.y}
            radius={Math.max(7, magneticSnapRadiusPx - 2)}
            fill={isDark ? "#e0f2fe10" : "#ffffffa8"}
            stroke={isDark ? "#7dd3fc66" : "#0ea5e955"}
            strokeWidth={0.8}
            opacity={0.42}
          />
          <Circle
            x={dragSnapPreview.x}
            y={dragSnapPreview.y}
            radius={1.75}
            fill={isDark ? "#e0f2fe" : "#0284c7"}
            opacity={0.62}
          />
        </Group>
      ) : null}

      {snapTarget && activeTool === "polyline"
        ? (() => {
            const sx = m2px(snapTarget.x, designPpm);
            const sy = m2px(snapTarget.y, designPpm);
            const r = Math.max(m2px(snapRadiusMeters * 0.55, designPpm), 14);
            return (
              <Group listening={false}>
                <Circle
                  x={sx}
                  y={sy}
                  radius={r}
                  stroke="#22c55e"
                  strokeWidth={1.5}
                  dash={[5, 4]}
                  opacity={0.85}
                />
                <Circle x={sx} y={sy} radius={4} fill="#22c55e" opacity={0.9} />
              </Group>
            );
          })()
        : null}

      {activeTool === "polyline" && (
        <Group listening={false}>
          {draftPreviewSmoothPx.length >= 4 && (
            <Line
              points={draftPreviewSmoothPx}
              stroke="#2465f5"
              strokeWidth={Math.max(2 * scale, m2px(0.18, designPpm))}
              lineCap="round"
              lineJoin="round"
            />
          )}
          {ghost && lastX !== undefined && lastY !== undefined && (
            <>
              {ghost.radius && (
                <Circle
                  x={ghost.x}
                  y={ghost.y}
                  radius={ghost.radius}
                  stroke="#2465f5"
                  dash={[4 * scale, 3 * scale]}
                  strokeWidth={1.5 * scale}
                />
              )}
              {ghost.aligned && (
                <Line
                  points={[lastX, lastY, ghost.x, ghost.y]}
                  stroke="#06b6d4"
                  strokeWidth={3 * scale}
                />
              )}
              <Line
                opacity={0.5}
                points={[lastX, lastY, ghost.x, ghost.y]}
                stroke="#2465f5"
                dash={[5 * scale, 5 * scale]}
                strokeWidth={1.6 * scale}
                lineCap="round"
              />
              <Circle
                x={ghost.x}
                y={ghost.y}
                radius={4.5 * scale}
                fill="#fff"
                stroke="#2465f5"
                strokeWidth={1.5 * scale}
              />
              <Group
                x={
                  ghost.x +
                  (ghost.x + (labelWidth + 12) * scale > rightEdge
                    ? -labelWidth - 12
                    : 12) *
                    scale
                }
                y={
                  ghost.y +
                  (ghost.radius
                    ? -42
                    : ghost.y + 34 * scale > bottomEdge
                      ? -34
                      : 10) *
                    scale
                }
                scaleX={scale}
                scaleY={scale}
              >
                <Rect
                  width={labelWidth}
                  height={24}
                  fill="#0f172a"
                  cornerRadius={6}
                />
                <Text
                  text={ghost.label}
                  width={labelWidth}
                  height={24}
                  align="center"
                  verticalAlign="middle"
                  fill="#fff"
                  fontSize={12}
                  fontStyle="bold"
                />
              </Group>
            </>
          )}
          {draftPointsPx.map((x, i) =>
            i % 2 === 0 ? (
              <Circle
                key={i}
                x={x}
                y={draftPointsPx[i + 1]}
                radius={4.5 * scale}
                strokeWidth={2 * scale}
                stroke="#2465f5"
                fill={i === draftPointsPx.length - 2 ? "#2465f5" : "#fff"}
              />
            ) : null
          )}
          {draftCloseTarget && (
            <Circle
              x={draftPointsPx[0]}
              y={draftPointsPx[1]}
              radius={13 * scale}
              fill="#2465f522"
              stroke="#2465f5"
              strokeWidth={2 * scale}
            />
          )}
        </Group>
      )}

      {cursor ? (
        <Group
          listening={false}
          x={cursor.snappedPx.x}
          y={cursor.snappedPx.y}
          scaleX={scale}
          scaleY={scale}
        >
          <Line
            points={[0, -10, 0, 10]}
            stroke="#4a5568"
            strokeWidth={1}
            dash={[3, 3]}
          />
          <Line
            points={[-10, 0, 10, 0]}
            stroke="#4a5568"
            strokeWidth={1}
            dash={[3, 3]}
          />
        </Group>
      ) : null}
    </Layer>
  );
}
