import { Circle, Group, Layer, Line, Rect, Text } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { FieldOverlayContent } from "@/components/canvas/renderers/field-layer";
import {
  RotationGuideOverlay,
  type RotationGuide,
} from "@/components/canvas/renderers/rotation-guide";
import { m2px } from "@/lib/track/units";
import type { CursorState, RectLike } from "@/lib/canvas/shared";

interface TrackCanvasEditorOverlaysProps {
  activeTool: string;
  touchAim?: boolean;
  cursor: CursorState | null;
  designPpm: number;
  closing: boolean;
  preview: { incoming: number[]; outgoing: number[] } | null;
  leftEdge: number;
  topEdge: number;
  draftPointsPx: number[];
  ghost: {
    x: number;
    y: number;
    label: string;
    heightLabel?: string;
    finish?: boolean;
    grip?: { x: number; y: number };
    radius?: number;
    touch?: boolean;
    aligned?: boolean;
  } | null;
  viewportScale: number;
  rightEdge: number;
  bottomEdge: number;
  draftPreviewSmoothPx: number[];
  dragSnapPreview: { x: number; y: number } | null;
  effectiveSelectionFrame: RectLike | null;
  hoverCell: { x: number; y: number } | null;
  isDark: boolean;
  magneticSnapRadiusPx: number;
  marqueeRect: RectLike | null;
  onRotateStart: (event: KonvaEventObject<MouseEvent | TouchEvent>) => void;
  rotationGuide: RotationGuide | null;
  showRotationGuide: boolean;
  snapRadiusMeters: number;
  snapTarget: { x: number; y: number; id: string } | null;
  stepPx: number;
}

export default function TrackCanvasEditorOverlays({
  activeTool,
  touchAim,
  cursor,
  designPpm,
  closing,
  preview,
  leftEdge,
  topEdge,
  draftPointsPx,
  ghost,
  viewportScale,
  rightEdge,
  bottomEdge,
  draftPreviewSmoothPx,
  dragSnapPreview,
  effectiveSelectionFrame,
  hoverCell,
  isDark,
  magneticSnapRadiusPx,
  marqueeRect,
  onRotateStart,
  rotationGuide,
  showRotationGuide,
  snapRadiusMeters,
  snapTarget,
  stepPx,
}: TrackCanvasEditorOverlaysProps) {
  const scale = 1 / Math.max(0.1, viewportScale);
  const labelWidth = (ghost?.label.length ?? 0) * 7 + 18;
  const heightWidth = ghost?.heightLabel
    ? ghost.heightLabel.length * 7 + 18
    : 0;
  const totalWidth = labelWidth + (heightWidth ? heightWidth + 4 : 0);
  const anchor = ghost?.grip ?? ghost;
  const labelX = anchor
    ? Math.max(
        leftEdge + 4 * scale,
        Math.min(
          anchor.x - (totalWidth * scale) / 2,
          rightEdge - (totalWidth + 4) * scale
        )
      )
    : 0;
  const labelGap = ghost?.touch ? 60 : 30;
  const labelY = anchor
    ? Math.min(
        bottomEdge - 28 * scale,
        anchor.y - (labelGap + 14) * scale < topEdge
          ? anchor.y + (labelGap - 12) * scale
          : anchor.y - (labelGap + 12) * scale
      )
    : 0;
  const lineWidth = Math.max(2 * scale, m2px(0.18, designPpm));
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

      {showRotationGuide && rotationGuide ? (
        <RotationGuideOverlay
          isDark={isDark}
          onRotateStart={onRotateStart}
          rotationGuide={rotationGuide}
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
              strokeWidth={lineWidth}
              lineCap="round"
              lineJoin="round"
            />
          )}
          {preview && preview.incoming.length >= 4 && (
            <Line
              points={preview.incoming}
              stroke="#2465f5"
              strokeWidth={lineWidth}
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
                  strokeWidth={scale}
                />
              )}
              {preview && (
                <Line
                  points={preview.outgoing}
                  stroke="#2465f5"
                  strokeWidth={lineWidth}
                  opacity={ghost.grip ? 1 : 0.5}
                  lineCap="round"
                  lineJoin="round"
                />
              )}
              {ghost.grip && preview && (
                <Circle
                  x={ghost.x}
                  y={ghost.y}
                  radius={4.5 * scale}
                  fill="#2465f5"
                  stroke="#fff"
                  strokeWidth={scale}
                />
              )}
              {ghost.grip && (
                <Line
                  points={[ghost.x, ghost.y, ghost.grip.x, ghost.grip.y]}
                  stroke="#2465f5"
                  strokeWidth={scale}
                />
              )}
              {!closing && !ghost.finish && anchor && (
                <Circle
                  x={anchor.x}
                  y={anchor.y}
                  radius={(ghost.grip ? 6 : 3.5) * scale}
                  fill="#2465f5"
                  stroke="#fff"
                  strokeWidth={1.5 * scale}
                />
              )}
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
          {ghost && (closing || ghost.finish) && (
            <Circle
              x={ghost.x}
              y={ghost.y}
              radius={13 * scale}
              fill="#2465f522"
              stroke="#2465f5"
              strokeWidth={2 * scale}
            />
          )}
          {ghost && (
            <Group x={labelX} y={labelY} scaleX={scale} scaleY={scale}>
              <Rect
                width={labelWidth}
                height={24}
                fill={closing || ghost.radius ? "#2465f5" : "#0f172a"}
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
              {ghost.heightLabel && (
                <Group x={labelWidth + 4}>
                  <Rect
                    width={heightWidth}
                    height={24}
                    fill="#334155"
                    cornerRadius={6}
                  />
                  <Text
                    text={ghost.heightLabel}
                    width={heightWidth}
                    height={24}
                    align="center"
                    verticalAlign="middle"
                    fill="#fff"
                    fontSize={12}
                  />
                </Group>
              )}
            </Group>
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
          {touchAim && (
            <Circle
              radius={10}
              stroke="#2465f5"
              strokeWidth={2}
              fill="white"
              opacity={0.9}
            />
          )}
          <Line
            points={[0, -10, 0, 10]}
            stroke="#4a5568"
            strokeWidth={1}
            dash={touchAim ? undefined : [3, 3]}
          />
          <Line
            points={[-10, 0, 10, 0]}
            stroke="#4a5568"
            strokeWidth={1}
            dash={touchAim ? undefined : [3, 3]}
          />
        </Group>
      ) : null}
    </Layer>
  );
}
