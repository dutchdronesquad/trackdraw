import type { ReactNode } from "react";
import { Group, Rect, Text } from "react-konva";

export type SizeTagGlyph = (props: {
  x: number;
  radius: number;
  color: string;
  strokeWidth: number;
}) => ReactNode;

interface SizeTagProps {
  clearance?: number;
  viewportScale?: number;
  glyph: SizeTagGlyph;
  /** Half the item's local footprint across and along, in canvas pixels. */
  halfDepth: number;
  halfWidth: number;
  isDark: boolean;
  ppm: number;
  /** Rotation of the parent group, so the tag can stay level. */
  rotation: number;
  text: string;
}

/** Level pill with a small glyph and a measurement, placed above an item. */
export function SizeTag({
  glyph,
  clearance = 0,
  viewportScale = 1,
  halfDepth,
  halfWidth,
  isDark,
  ppm,
  rotation,
  text,
}: SizeTagProps) {
  const ink = isDark ? "#94a3b8" : "#64748b";
  const angle = (rotation * Math.PI) / 180;
  const halfExtentY =
    Math.abs(Math.sin(angle)) * halfWidth +
    Math.abs(Math.cos(angle)) * halfDepth;

  // Annotations follow screen pixels, rather than growing with small-field zoom.
  const fontSize =
    Math.min(16, Math.max(10, ppm * 0.16)) / Math.max(0.15, viewportScale);
  const glyphSize = fontSize * 0.9;
  const padX = fontSize * 0.6;
  const gap = fontSize * 0.4;
  const textWidth = text.length * fontSize * 0.6;
  const height = fontSize * 1.7;
  const width = padX * 2 + glyphSize + gap + textWidth;
  const glyphX = -width / 2 + padX + glyphSize / 2;
  const radius = glyphSize / 2;

  return (
    <Group rotation={-rotation} listening={false}>
      <Group
        y={-(Math.max(halfExtentY, clearance) + fontSize * 0.8 + height / 2)}
      >
        <Rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          cornerRadius={height / 2}
          fill={isDark ? "#0f172a" : "#ffffff"}
          opacity={0.92}
          stroke={isDark ? "#334155" : "#cbd5e1"}
          strokeWidth={1 / Math.max(0.15, viewportScale)}
        />
        {glyph({
          x: glyphX,
          radius,
          color: ink,
          strokeWidth: 1 / Math.max(0.15, viewportScale),
        })}
        <Text
          x={glyphX + radius + gap}
          y={-fontSize / 2}
          text={text}
          fontSize={fontSize}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fill={ink}
        />
      </Group>
    </Group>
  );
}
