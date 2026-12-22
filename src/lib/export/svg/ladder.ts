import { getLadder2DShape } from "@/lib/track/shape2d";
import type { LadderShape } from "@/lib/types";
import { m } from "./utils";
import { frameSymbolToSvg } from "./frame-symbol";

export function ladderToSvg(s: LadderShape, ppm: number): string {
  const cx = m(s.x, ppm);
  const cy = m(s.y, ppm);
  const ladder = getLadder2DShape(s, ppm);
  const { color, depth, radius, width } = ladder;
  if (ladder.variant === "frame-only") {
    return `<g transform="translate(${cx},${cy}) rotate(${s.rotation})">
    ${frameSymbolToSvg({
      width,
      depth,
      panelWidth: ladder.panelWidth,
      levels: Math.max(1, s.rungs ?? 3),
      raised: (s.elevation ?? 0) > 0,
      color,
    })}
  </g>`;
  }
  return `<g transform="rotate(${s.rotation},${cx},${cy})">
    <rect x="${cx - width / 2}" y="${cy - depth / 2}" width="${width}" height="${depth}" fill="${color}" fill-opacity="0.16" rx="${radius}"/>
    <rect x="${cx - width / 2}" y="${cy - depth / 2}" width="${width}" height="${depth}" stroke="${color}" stroke-width="2" fill="none" rx="${radius}"/>
  </g>`;
}
