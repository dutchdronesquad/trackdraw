import { getTunnel2DShape } from "@/lib/track/shape2d";
import type { TunnelShape } from "@/lib/types";
import { m } from "./utils";

/** Matches the canvas footprint: walls, dashed open ends, chevrons to the exit. */
export function tunnelToSvg(s: TunnelShape, ppm: number): string {
  const cx = m(s.x, ppm);
  const cy = m(s.y, ppm);
  const { color, length, openingWidth, wall } = getTunnel2DShape(s, ppm);
  const half = length / 2;
  const wallX = openingWidth / 2 + wall / 2;
  const chevron = Math.min(openingWidth * 0.28, length * 0.18);
  const stroke = Math.max(1.5, Math.min(3, chevron * 0.22));
  const gap = chevron * 0.9;
  const chevrons = [-gap / 2, gap / 2]
    .map(
      (offset) =>
        `<path d="M${-chevron * 0.75} ${offset - chevron / 2}L0 ${offset + chevron / 2}L${chevron * 0.75} ${offset - chevron / 2}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`
    )
    .join("\n    ");

  return `<g transform="translate(${cx},${cy}) rotate(${s.rotation + 180})">
    <rect x="${-openingWidth / 2}" y="${-half}" width="${openingWidth}" height="${length}" fill="${color}" fill-opacity="0.16"/>
    <rect x="${-wallX - wall / 2}" y="${-half}" width="${wall}" height="${length}" fill="${color}"/>
    <rect x="${wallX - wall / 2}" y="${-half}" width="${wall}" height="${length}" fill="${color}"/>
    <path d="M${-openingWidth / 2} ${-half}H${openingWidth / 2}M${-openingWidth / 2} ${half}H${openingWidth / 2}" stroke="${color}" stroke-width="1.2" stroke-dasharray="4 4" stroke-opacity="0.7"/>
    ${chevrons}
  </g>`;
}
