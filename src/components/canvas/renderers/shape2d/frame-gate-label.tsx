import { Circle, Line, Rect } from "react-konva";
import { useTranslations } from "use-intl";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { getFrameGateSizeLabel } from "@/lib/track/frame-gate";
import type { Translate } from "@/lib/track/items/registry";
import { m2px } from "@/lib/track/units";
import type { GateShape } from "@/lib/types";
import { SizeTag } from "./size-tag";

interface FrameGateSizeTagProps {
  clearance?: number;
  viewportScale?: number;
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
  clearance = 0,
  viewportScale = 1,
  ppm,
  rotation,
  shape,
}: FrameGateSizeTagProps) {
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const label = getFrameGateSizeLabel(shape, unitSystem, tShapes);
  if (!label) return null;

  const layout = getFrameGateLayout(shape);

  return (
    <SizeTag
      clearance={clearance}
      isDark={isDark}
      viewportScale={viewportScale}
      ppm={ppm}
      rotation={rotation}
      halfWidth={m2px(layout.outerWidth, ppm) / 2}
      halfDepth={Math.max(m2px(layout.thick, ppm), 7) / 2}
      text={label.text}
      glyph={({ x, radius: r, color, strokeWidth }) => {
        if (label.profile === "hoop") {
          return (
            <Circle x={x} radius={r} stroke={color} strokeWidth={strokeWidth} />
          );
        }
        if (label.profile === "hexagon") {
          const points = Array.from({ length: 6 }, (_, index) => {
            const a = (index * Math.PI) / 3;
            return [x + r * Math.cos(a), r * Math.sin(a)];
          }).flat();
          return (
            <Line
              points={points}
              closed
              stroke={color}
              strokeWidth={strokeWidth}
            />
          );
        }
        return (
          <Rect
            x={x - r * 0.85}
            y={-r * 0.85}
            width={r * 1.7}
            height={r * 1.7}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        );
      }}
    />
  );
}
