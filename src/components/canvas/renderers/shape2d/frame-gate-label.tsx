import { Circle, Group, Line, Rect, Text } from "react-konva";
import { useTranslations } from "use-intl";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { getFrameGateSizeLabel } from "@/lib/track/frame-gate";
import type { Translate } from "@/lib/track/items/registry";
import { m2px } from "@/lib/track/units";
import type { GateShape } from "@/lib/types";

interface FrameGateSizeTagProps {
  isDark: boolean;
  ppm: number;
  /** Rotation of the parent group, so the tag can stay level. */
  rotation: number;
  shape: GateShape;
}

/**
 * Level tag with a profile glyph and the clear opening. The three closed
 * frames share the same top-down bar, so the tag tells them apart.
 */
export function FrameGateSizeTag({
  isDark,
  ppm,
  rotation,
  shape,
}: FrameGateSizeTagProps) {
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const label = getFrameGateSizeLabel(shape, unitSystem, tShapes);
  if (!label) return null;

  const ink = isDark ? "#94a3b8" : "#64748b";
  const layout = getFrameGateLayout(shape);
  const angle = (rotation * Math.PI) / 180;
  const halfWidth = m2px(layout.outerWidth, ppm) / 2;
  const halfDepth = Math.max(m2px(layout.thick, ppm), 7) / 2;
  const halfExtentY =
    Math.abs(Math.sin(angle)) * halfWidth +
    Math.abs(Math.cos(angle)) * halfDepth;

  const fontSize = Math.min(16, Math.max(7, ppm * 0.16));
  const glyph = fontSize * 0.9;
  const padX = fontSize * 0.6;
  const gap = fontSize * 0.4;
  const textWidth = label.text.length * fontSize * 0.6;
  const height = fontSize * 1.7;
  const width = padX * 2 + glyph + gap + textWidth;
  const glyphX = -width / 2 + padX + glyph / 2;
  const r = glyph / 2;

  let icon;
  if (label.profile === "hoop") {
    icon = <Circle x={glyphX} radius={r} stroke={ink} strokeWidth={1} />;
  } else if (label.profile === "hexagon") {
    const points = Array.from({ length: 6 }, (_, index) => {
      const a = (index * Math.PI) / 3;
      return [glyphX + r * Math.cos(a), r * Math.sin(a)];
    }).flat();
    icon = <Line points={points} closed stroke={ink} strokeWidth={1} />;
  } else {
    icon = (
      <Rect
        x={glyphX - r * 0.85}
        y={-r * 0.85}
        width={r * 1.7}
        height={r * 1.7}
        stroke={ink}
        strokeWidth={1}
      />
    );
  }

  return (
    <Group rotation={-rotation} listening={false}>
      <Group y={-(halfExtentY + fontSize * 0.8 + height / 2)}>
        <Rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          cornerRadius={height / 2}
          fill={isDark ? "#0f172a" : "#ffffff"}
          opacity={0.92}
          stroke={isDark ? "#334155" : "#cbd5e1"}
          strokeWidth={1}
        />
        {icon}
        <Text
          x={glyphX + r + gap}
          y={-fontSize / 2}
          text={label.text}
          fontSize={fontSize}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fill={ink}
        />
      </Group>
    </Group>
  );
}
