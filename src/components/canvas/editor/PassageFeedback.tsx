import { memo, useMemo } from "react";
import { Circle, Layer } from "react-konva";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement } from "@/lib/track/units";
import { locationOf } from "@/lib/track/track-check";
import type { PolylinePoint, Shape } from "@/lib/types";

export const CheckRings = memo(function CheckRings({
  ppm,
  scale,
}: {
  ppm: number;
  scale: number;
}) {
  const check = useTrackCheck();
  if (!check?.active || !check.report) return null;
  const items = check.current ? [check.current] : check.report.issues;
  return (
    <Layer listening={false}>
      {items.map((item) => {
        if (check.current && !check.report?.items.some((i) => i.id === item.id))
          return null;
        const point = locationOf(item);
        if (!point) return null;
        return (
          <Circle
            key={item.id}
            x={point.x * ppm}
            y={point.y * ppm}
            radius={18 / scale}
            stroke="#d97706"
            strokeWidth={2 / scale}
            dash={[4 / scale, 3 / scale]}
          />
        );
      })}
    </Layer>
  );
});

type Point = Pick<PolylinePoint, "x" | "y">;
export function PassageFeedback({
  from,
  to,
  shapes,
  scale,
  x,
  y,
}: {
  from: Point;
  to: Point;
  shapes: Record<string, Shape>;
  scale: number;
  x: number;
  y: number;
}) {
  const check = useTrackCheck();
  const { unitSystem } = useMeasurementUnitSystem();
  const flags = useMemo(
    () => Object.values(shapes).filter((s) => s.kind === "flag"),
    [shapes]
  );
  if (!check) return null;
  const dx = to.x - from.x,
    dy = to.y - from.y;
  let gap = check.margin;
  for (const f of flags) {
    const u = Math.min(
      1,
      Math.max(
        0,
        ((f.x - from.x) * dx + (f.y - from.y) * dy) / (dx * dx + dy * dy || 1)
      )
    );
    gap = Math.min(
      gap,
      Math.hypot(from.x + u * dx - f.x, from.y + u * dy - f.y)
    );
  }
  if (gap === check.margin) return null;
  return (
    <div
      className="pointer-events-none absolute z-20 rounded-full bg-amber-800 px-2 py-1 text-xs whitespace-nowrap text-white"
      style={{ left: x + to.x * scale + 12, top: y + to.y * scale - 36 }}
    >
      {formatMeasurement(gap, unitSystem, { precision: 2 })}
    </div>
  );
}
