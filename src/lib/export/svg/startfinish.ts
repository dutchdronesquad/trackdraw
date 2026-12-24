import {
  getStartFinish2DShape,
  START_PAD_TEXT_COLOR,
} from "@/lib/track/shape2d";
import { getShapeTimingMarker, getTimingMarkerColor } from "@/lib/track/timing";
import type { StartFinishShape } from "@/lib/types";
import { m } from "./utils";

export function startfinishToSvg(s: StartFinishShape, ppm: number): string {
  const cx = m(s.x, ppm);
  const cy = m(s.y, ppm);
  const marker = getShapeTimingMarker(s);
  const base = getStartFinish2DShape(s, ppm);
  const color = marker ? getTimingMarkerColor(marker) : base.color;
  const { padDepth, padWidth, pads } = base;
  const padMarkup = pads
    .map(({ index, x }) => {
      const fontSize = Math.max(7, padWidth * 0.45);
      return `<g transform="translate(${x},0)">
        <rect x="${-padWidth / 2}" y="${-padDepth / 2}" width="${padWidth}" height="${padDepth}" fill="#263448" stroke="${color}" stroke-width="${padWidth * 0.075}" rx="${padWidth * 0.1}"/>
        <circle r="${padWidth * 0.335}" fill="none" stroke="#d7e5ef" stroke-width="${padWidth * 0.03}"/>
        <path d="M ${-padWidth * 0.24} ${-padDepth * 0.36} L 0 ${-padDepth * 0.44} L ${padWidth * 0.24} ${-padDepth * 0.36}" fill="none" stroke="${color}" stroke-width="${padWidth * 0.065}"/>
        <text x="0" y="${fontSize * 0.35}" font-size="${fontSize}" font-family="sans-serif" font-weight="bold" fill="${START_PAD_TEXT_COLOR}" text-anchor="middle">${index + 1}</text>
      </g>`;
    })
    .join("");
  return `<g transform="translate(${cx},${cy}) rotate(${s.rotation})">
    ${padMarkup}
  </g>`;
}
