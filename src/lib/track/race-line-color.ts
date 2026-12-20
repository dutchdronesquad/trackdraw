import type { PolylineShape } from "@/lib/types";
import { getPolyline2DDerived } from "./polyline-derived";

export function raceLineHeightColor(z: number, min: number, max: number) {
  const t =
    max > min ? Math.min(1, Math.max(0, (z - min) / (max - min))) * 2 : 0;
  const low = [36, 101, 245];
  const mid = [139, 92, 246];
  const high = [249, 115, 22];
  const [a, b, f] =
    t <= 1 ? ([low, mid, t] as const) : ([mid, high, t - 1] as const);
  return (
    "#" +
    a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * f)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

export function raceLinePalette(path: PolylineShape) {
  let min = Infinity,
    max = -Infinity;
  for (const p of path.points) {
    min = Math.min(min, p.z ?? 0);
    max = Math.max(max, p.z ?? 0);
  }
  return (z: number) => raceLineHeightColor(z, min, max);
}

// Follow each bend instead of projecting a single gradient across the canvas.
export function raceLineStrokes(path: PolylineShape, ppm: number) {
  const color = raceLinePalette(path);
  return getPolyline2DDerived(path).smoothSegmentPoints.flatMap((segment) => {
    let previous = color(segment[0]?.z ?? 0);
    return segment.slice(1).map((end, i) => {
      const start = segment[i];
      const z = start.z ?? 0,
        next = end.z ?? 0;
      const from = previous,
        to = z === next ? from : color(next);
      previous = to;
      return {
        x: start.x * ppm,
        y: start.y * ppm,
        x2: end.x * ppm,
        y2: end.y * ppm,
        from,
        mid: z === next ? from : color((z + next) / 2),
        to,
      };
    });
  });
}
