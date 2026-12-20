import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { memo, useMemo } from "react";
import { Group, Line, Shape, Text, Rect } from "react-konva";
import { useTranslations } from "use-intl";
import { useTheme } from "@/hooks/useTheme";
import { raceLineStrokes } from "@/lib/track/race-line-color";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import type { PolylineShape } from "@/lib/types";

export const HeightRaceLine = memo(function HeightRaceLine({
  path,
  ppm,
  viewportScale,
}: {
  path: PolylineShape;
  ppm: number;
  viewportScale: number;
}) {
  const t = useTranslations("shapes");
  const dark = useTheme() === "dark";
  const foreground = dark ? "#ffffff" : "#0f172a";
  const strokes = useMemo(() => raceLineStrokes(path, ppm), [path, ppm]);
  const first = getPolyline2DDerived(path).smoothPoints[0];
  const width = ppm * (path.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH);
  const size = Math.max(6, width * 1.6);
  const start = t("raceLineStart");
  const labelWidth = 20 + start.length * 7;
  const scale = 1 / Math.max(0.1, viewportScale);
  const left = (first?.x ?? 0) * ppm - (labelWidth + 10) * scale;
  return (
    <Group listening={false}>
      <Shape
        sceneFunc={(ctx) => {
          ctx.setAttr("lineWidth", width);
          ctx.setAttr("lineCap", "round");
          for (const { x, y, x2, y2, from, mid, to } of strokes) {
            const gradient = ctx.createLinearGradient(x, y, x2, y2);
            gradient.addColorStop(0, from);
            gradient.addColorStop(0.5, mid);
            gradient.addColorStop(1, to);
            ctx.setAttr("strokeStyle", gradient);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }}
      />
      {getPolyline2DDerived(path).arrowMarkers.map(({ x, y, angle }, index) => (
        <Line
          key={index}
          x={x * ppm}
          y={y * ppm}
          rotation={(angle * 180) / Math.PI}
          points={[-size * 0.5, -size, size * 0.5, 0, -size * 0.5, size]}
          stroke={foreground}
          opacity={0.35}
          strokeWidth={Math.max(2, width * 0.6)}
          lineJoin="round"
          lineCap="round"
        />
      ))}
      {path.closed && first && (
        <Group
          scaleX={scale}
          scaleY={scale}
          x={left >= 0 ? left : first.x * ppm + 10 * scale}
          y={first.y * ppm - 10 * scale}
        >
          <Rect
            width={labelWidth}
            height={20}
            cornerRadius={10}
            fill={foreground}
          />
          <Text
            text={start}
            width={labelWidth}
            height={20}
            align="center"
            verticalAlign="middle"
            fontStyle="bold"
            fontSize={12}
            fill={dark ? "#0f172a" : "#ffffff"}
          />
        </Group>
      )}
    </Group>
  );
});
