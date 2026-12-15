import { Group, Line } from "react-konva";
import { useTranslations } from "use-intl";
import { getTunnelLayout } from "@trackdraw/schema/geometry/tunnel";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import type { Translate } from "@/lib/track/items/registry";
import { getTunnelSizeLabel } from "@/lib/track/tunnel";
import { m2px } from "@/lib/track/units";
import type { TunnelShape } from "@/lib/types";
import { SizeTag } from "./size-tag";

interface TunnelSizeTagProps {
  isDark: boolean;
  ppm: number;
  /** Rotation of the parent group, so the tag can stay level. */
  rotation: number;
  shape: TunnelShape;
}

/** Level tag with a tunnel glyph, the clear opening and the travel length. */
export function TunnelSizeTag({
  isDark,
  ppm,
  rotation,
  shape,
}: TunnelSizeTagProps) {
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const label = getTunnelSizeLabel(shape, unitSystem, tShapes);
  const layout = getTunnelLayout(shape);

  return (
    <SizeTag
      isDark={isDark}
      ppm={ppm}
      rotation={rotation}
      halfWidth={m2px(layout.outerWidth, ppm) / 2}
      halfDepth={m2px(layout.length, ppm) / 2}
      text={label.text}
      glyph={({ x, radius: r, color }) => (
        <Group x={x}>
          <Line
            points={[-r, -r * 0.7, r, -r * 0.7]}
            stroke={color}
            strokeWidth={1}
          />
          <Line
            points={[-r, r * 0.7, r, r * 0.7]}
            stroke={color}
            strokeWidth={1}
          />
          <Line
            points={[-r, -r * 0.7, -r, r * 0.7]}
            stroke={color}
            strokeWidth={1}
            dash={[1.5, 1.5]}
          />
          <Line
            points={[r, -r * 0.7, r, r * 0.7]}
            stroke={color}
            strokeWidth={1}
            dash={[1.5, 1.5]}
          />
        </Group>
      )}
    />
  );
}
