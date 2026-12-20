import { raceLineStrokes } from "@/lib/track/race-line-color";
import shapes from "@lang/en-US/shapes.json";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import {
  getPolyline2DDerived,
  getRouteWarningSegmentColor,
  getPolylineRouteWarningSegmentVisuals,
  getPolylineSmoothSegmentPointsPx,
} from "@/lib/track/polyline-derived";
import type { PolylineShape } from "@/lib/types";
import { m } from "./utils";

export function polylineToSvg(
  s: PolylineShape,
  ppm: number,
  showWarningVisuals = false,
  index = 0,
  theme: "light" | "dark" = "dark"
): string {
  const pts = getPolyline2DDerived(s).smoothPoints;
  if (pts.length < 2) return "";
  const d = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${m(p.x, ppm)},${m(p.y, ppm)}`)
    .join(" ");
  const sw = m(s.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH, ppm);
  if (s.colorMode === "height") {
    const fg = theme === "dark" ? "#ffffff" : "#0f172a";
    const size = Math.max(6, sw * 1.6);
    const strokes = raceLineStrokes(s, ppm)
      .map(({ x, y, x2, y2, from, mid, to }, i) => {
        const id = `rl-${index}-${i}`;
        return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"><stop stop-color="${from}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${to}"/></linearGradient><path d="M${x},${y} L${x2},${y2}" stroke="url(#${id})"/>`;
      })
      .join("");
    const arrows = getPolyline2DDerived(s)
      .arrowMarkers.map(
        ({ x, y, angle }) =>
          `<path transform="translate(${x * ppm} ${y * ppm}) rotate(${(angle * 180) / Math.PI})" d="M${-size / 2},${-size} L${size / 2},0 L${-size / 2},${size}" stroke="${fg}" opacity=".35" stroke-width="${Math.max(2, sw * 0.6)}"/>`
      )
      .join("");
    const start = s.closed
      ? `<g transform="translate(${pts[0].x * ppm - 37} ${pts[0].y * ppm})"><rect x="-27" y="-10" width="54" height="20" rx="10" fill="${fg}"/><text y="4" text-anchor="middle" font-size="12" font-weight="bold" fill="${theme === "dark" ? "#0f172a" : "#fff"}">${shapes.raceLineStart}</text></g>`
      : "";
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${sw}">${strokes}${arrows}${start}</g>`;
  }
  const color = s.color ?? "#3b82f6";
  const closed = s.closed ? " Z" : "";
  const warningSegments = showWarningVisuals
    ? getPolylineRouteWarningSegmentVisuals(s)
    : [];
  const warningKindBySegment = new Map(
    warningSegments.map((segment) => [segment.segmentIndex, segment.kind])
  );
  const smoothSegmentPx = showWarningVisuals
    ? getPolylineSmoothSegmentPointsPx(s, ppm)
    : [];
  const segmentMarkup =
    showWarningVisuals && warningSegments.length
      ? smoothSegmentPx
          .map((points, segmentIndex) => {
            if (!points || points.length < 4) return "";
            const warningKind = warningKindBySegment.get(segmentIndex);
            const stroke = getRouteWarningSegmentColor(warningKind, color);
            const segmentPath = points
              .reduce<string[]>((commands, value, index) => {
                if (index % 2 === 0) {
                  commands.push(
                    `${index === 0 ? "M" : "L"}${value},${points[index + 1]}`
                  );
                }
                return commands;
              }, [])
              .join(" ");
            return `<path d="${segmentPath}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
          })
          .join("")
      : "";

  return `<g>
    <path d="${d}${closed}" fill="none" stroke="${color}" stroke-width="${sw * 2}" stroke-opacity="0.12" stroke-linecap="round" stroke-linejoin="round"/>
    ${
      showWarningVisuals && warningSegments.length
        ? segmentMarkup
        : `<path d="${d}${closed}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`
    }
  </g>`;
}
