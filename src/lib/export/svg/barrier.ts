import {
  getBarrier2DShape,
  getBarrierMarks,
  SYMBOL_TRIM_COLOR,
} from "@/lib/track/shape2d";
import type { BarrierShape } from "@/lib/types";
import { m } from "./utils";

export function barrierToSvg(s: BarrierShape, ppm: number): string {
  const { color, depth, radius, variant, width } = getBarrier2DShape(s, ppm);
  const marks = getBarrierMarks(variant, width, depth);
  // The canvas turns barriers half a turn, so mirror the marks to keep the
  // chevrons pointing the same way as on the canvas and in 3D.
  const lines = marks.lines
    .map(
      (points) =>
        `<polyline points="${points.map((value) => -value).join(" ")}" stroke="${SYMBOL_TRIM_COLOR}" stroke-width="${marks.strokeWidth}" fill="none" stroke-linejoin="round"/>`
    )
    .join("\n    ");

  return `<g transform="translate(${m(s.x, ppm)},${m(s.y, ppm)}) rotate(${s.rotation})">
    <rect x="${-width / 2}" y="${-depth / 2}" width="${width}" height="${depth}" rx="${radius}" fill="${color}"/>
    ${lines}
  </g>`;
}
