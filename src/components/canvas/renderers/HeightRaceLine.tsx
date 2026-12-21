import { getLeadIn } from "@/lib/track/lead-in";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { memo, useMemo } from "react";
import { Group, Line, Shape, Text, Rect, Circle } from "react-konva";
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
  const branch = useMemo(() => getLeadIn(path), [path]);
  const start = branch ? "⚑ " + t("raceLineStartFinish") : t("raceLineStart");
  const leadLabel = t("raceLineStart");
  const pad = branch?.points[0];
  const labelWidthForStart = 20 + leadLabel.length * 7;
  const labelWidth = 20 + start.length * 7;
  const scale = 1 / Math.max(0.1, viewportScale);
  const left = (first?.x ?? 0) * ppm - (labelWidth + 10) * scale;
  return (
    <Group listening={false}>
      <Shape
        sceneFunc={(ctx) => {
          ctx.setAttr("lineWidth", width);
          ctx.setAttr("lineCap", "round");
          ctx.setAttr("lineJoin", "round");
          for (let i = 0; i < strokes.length; i++) {
            const { x, y, x2, y2, from, mid, to } = strokes[i];
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x2, y2);
            if (from === mid && mid === to) {
              // One solid path for consecutive samples at the same colour.
              ctx.setAttr("strokeStyle", from);
              while (i + 1 < strokes.length) {
                const next = strokes[i + 1];
                if (
                  next.from !== from ||
                  next.mid !== from ||
                  next.to !== from ||
                  next.x !== strokes[i].x2 ||
                  next.y !== strokes[i].y2
                )
                  break;
                ctx.lineTo(next.x2, next.y2);
                i++;
              }
            } else {
              const gradient = ctx.createLinearGradient(x, y, x2, y2);
              gradient.addColorStop(0, from);
              gradient.addColorStop(0.5, mid);
              gradient.addColorStop(1, to);
              ctx.setAttr("strokeStyle", gradient);
            }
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
      {branch && pad && (
        <>
          <Line
            points={branch.samples.flatMap((p) => [p.x * ppm, p.y * ppm])}
            stroke={dark ? "#cbd5e1" : "#475569"}
            strokeWidth={Math.max(2 * scale, width * 0.75)}
            dash={[1 * scale, 6 * scale]}
            lineCap="round"
          />
          <Circle
            x={branch.join.x * ppm}
            y={branch.join.y * ppm}
            radius={4 * scale}
            fill="#64748b"
            stroke="white"
            strokeWidth={1.5 * scale}
          />
          <Group
            x={pad.x * ppm}
            y={pad.y * ppm - 1.6 * ppm - 26 * scale}
            scaleX={scale}
            scaleY={scale}
          >
            <Rect
              width={labelWidthForStart}
              x={-labelWidthForStart / 2}
              height={20}
              cornerRadius={10}
              fill={foreground}
            />
            <Text
              x={-labelWidthForStart / 2}
              width={labelWidthForStart}
              height={20}
              text={leadLabel}
              fontSize={12}
              fontStyle="bold"
              align="center"
              verticalAlign="middle"
              fill={dark ? "#0f172a" : "#fff"}
            />
          </Group>
        </>
      )}
      {path.closed && first && (
        <Group
          scaleX={scale}
          scaleY={scale}
          x={left >= 0 ? left : first.x * ppm + 10 * scale}
          y={first.y * ppm - (branch ? 30 : 10) * scale}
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
