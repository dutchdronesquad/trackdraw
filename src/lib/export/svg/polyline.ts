import { raceLinePalette } from "@/lib/track/race-line-color";
import shapes from "@lang/en-US/shapes.json";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import type { PolylineShape } from "@/lib/types";
import { m } from "./utils";

export function polylineToSvg(
  s: PolylineShape,
  ppm: number,
  index = 0,
  theme: "light" | "dark" = "dark"
): string {
  const {
    smoothPoints: pts,
    smoothSegmentPoints,
    arrowMarkers,
  } = getPolyline2DDerived(s);
  if (pts.length < 2) return "";
  const sw = m(s.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH, ppm);

  const fg = theme === "dark" ? "#ffffff" : "#0f172a";
  const size = Math.max(6, sw * 1.6);
  // Keep the sampled curve, but share a gradient across short runs of it.
  // One SVG gradient per sample makes dense race-day exports unnecessarily large.
  const color = raceLinePalette(s);
  const px = (v: number) => Math.round(v * ppm * 100) / 100;
  const strokes: string[] = [];
  const run = 6;
  for (const segment of smoothSegmentPoints) {
    for (let i = 0; i < segment.length - 1; i += run) {
      const points = segment.slice(i, i + run + 1);
      const a = points[0],
        b = points[points.length - 1];
      const d = points.map((p) => px(p.x) + "," + px(p.y)).join(" ");
      const from = color(a.z ?? 0),
        to = color(b.z ?? 0);
      const middle =
        points.length === 2
          ? ((a.z ?? 0) + (b.z ?? 0)) / 2
          : (points[Math.floor(points.length / 2)].z ?? 0);
      const mid = color(middle);
      if (from === mid && mid === to) {
        strokes.push(`<path d="M${d}" stroke="${from}"/>`);
        continue;
      }
      const id = `rl-${index}-${strokes.length}`;
      strokes.push(
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${px(a.x)}" y1="${px(a.y)}" x2="${px(b.x)}" y2="${px(b.y)}"><stop stop-color="${from}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${to}"/></linearGradient><path d="M${d}" stroke="url(#${id})"/>`
      );
    }
  }
  const arrows = arrowMarkers
    .map(
      ({ x, y, angle }) =>
        `<path transform="translate(${x * ppm} ${y * ppm}) rotate(${(angle * 180) / Math.PI})" d="M${-size / 2},${-size} L${size / 2},0 L${-size / 2},${size}" stroke="${fg}" opacity=".35" stroke-width="${Math.max(2, sw * 0.6)}"/>`
    )
    .join("");
  const start = s.closed
    ? `<g transform="translate(${pts[0].x * ppm - 37} ${pts[0].y * ppm})"><rect x="-27" y="-10" width="54" height="20" rx="10" fill="${fg}"/><text y="4" text-anchor="middle" font-size="12" font-weight="bold" fill="${theme === "dark" ? "#0f172a" : "#fff"}">${shapes.raceLineStart}</text></g>`
    : "";
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${sw}">${strokes.join("")}${arrows}${start}</g>`;
}
