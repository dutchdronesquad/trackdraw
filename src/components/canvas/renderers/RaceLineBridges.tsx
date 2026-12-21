import { memo, useMemo } from "react";
import { Shape } from "react-konva";
import type { Shape as TrackShape } from "@/lib/types";
import {
  raceLineCrossings,
  type Bridge,
} from "@/lib/track/race-line-crossings";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";

// Follow the actual bend on either side, clipping the last sample to length.
function arm(hit: Bridge, direction: number) {
  const points = hit.route.points,
    result = [];
  let x = hit.x,
    y = hit.y,
    left = hit.span;
  let i = hit.index + (direction > 0 ? 1 : 0);
  for (
    let count = 0;
    count < points.length && left > 0;
    count++, i += direction
  ) {
    // Closed routes repeat the first sample at the end.
    if (!points[i]) {
      if (!hit.route.line.closed) break;
      i = direction > 0 ? 1 : points.length - 2;
    }
    const p = points[i],
      d = Math.hypot(p.x - x, p.y - y);
    if (d > left) {
      result.push({
        x: x + ((p.x - x) * left) / d,
        y: y + ((p.y - y) * left) / d,
      });
      break;
    }
    result.push(p);
    left -= d;
    x = p.x;
    y = p.y;
  }
  return result;
}

export const RaceLineBridges = memo(function RaceLineBridges({
  shapes,
  ppm,
  dark,
}: {
  shapes: readonly TrackShape[];
  ppm: number;
  dark: boolean;
}) {
  const paths = useMemo(
    () =>
      raceLineCrossings(shapes).bridges.map((hit) => ({
        points: [...arm(hit, -1).reverse(), hit, ...arm(hit, 1)],
        width: hit.route.line.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH,
        color: hit.color,
        locked: hit.route.line.locked,
      })),
    [shapes]
  );
  if (!paths.length) return null;
  return (
    <Shape
      listening={false}
      sceneFunc={(ctx) => {
        ctx.setAttr("lineJoin", "round");
        ctx.setAttr("lineCap", "butt");
        for (const { points, width, color, locked } of paths) {
          ctx.beginPath();
          ctx.moveTo(points[0].x * ppm, points[0].y * ppm);
          for (let i = 1; i < points.length; i++)
            ctx.lineTo(points[i].x * ppm, points[i].y * ppm);
          ctx.setAttr("strokeStyle", dark ? "#111827" : "#f8fafc");
          ctx.setAttr("lineWidth", width * ppm + Math.max(3, width * ppm));
          ctx.stroke();
          ctx.setAttr("strokeStyle", color);
          ctx.setAttr("lineWidth", width * ppm);
          ctx.setAttr("globalAlpha", locked ? 0.58 : 1);
          ctx.stroke();
          ctx.setAttr("globalAlpha", 1);
        }
      }}
    />
  );
});
