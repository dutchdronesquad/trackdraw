import { getTower2DShape } from "@/lib/track/shape2d";
import type { TowerShape } from "@/lib/types";
import { m } from "./utils";
import { frameSymbolToSvg } from "./frame-symbol";

export function towerToSvg(s: TowerShape, ppm: number): string {
  const cx = m(s.x, ppm);
  const cy = m(s.y, ppm);
  const tower = getTower2DShape(s, ppm);
  const { depth, levelCount, radius, width } = tower;
  if (tower.variant === "frame-only") {
    return `<g transform="translate(${cx},${cy}) rotate(${s.rotation})">
    ${frameSymbolToSvg({
      width,
      depth,
      panelWidth: tower.panelWidth,
      levels: levelCount,
      raised: (s.elevation ?? 0) > 0,
      color: tower.color,
    })}
  </g>`;
  }
  const stroke = tower.frame.color;
  const fill = tower.panels.topColor;

  return `<g transform="translate(${cx},${cy}) rotate(${s.rotation})">
    <rect x="${-width / 2}" y="${-depth / 2}" width="${width}" height="${depth}" fill="${fill}" fill-opacity="0.16" rx="${radius}"/>
    <rect x="${-width / 2}" y="${-depth / 2}" width="${width}" height="${depth}" stroke="${stroke}" stroke-width="2" fill="none" rx="${radius}"/>
    <line x1="${-width / 2}" y1="0" x2="${width / 2}" y2="0" stroke="${stroke}" stroke-width="1" stroke-opacity="${levelCount > 1 ? 0.62 : 0.28}" stroke-dasharray="${levelCount > 1 ? "3 2" : "2 4"}"/>
  </g>`;
}
