import type { PolylineShape, RoutePassage, TrackDesign } from "../types";
import { passageVisits } from "./passages";
import { getPrimaryPolyline } from "./obstacleNumbering";

const arrows = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];
const compass = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];

export function passageLabel(
  link: RoutePassage,
  sequence: number,
  spatial = false
) {
  const angle = link.heading + (link.reverse ? Math.PI : 0);
  const index = ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8;
  const rise = Math.sin(link.pitch) * (link.reverse ? -1 : 1);
  const direction =
    Math.abs(rise) > 0.7
      ? rise > 0
        ? "UP"
        : "DN"
      : (spatial ? compass : arrows)[index];
  const detail =
    link.mode === "opening"
      ? " L" + (Number(link.level) + 1)
      : link.mode === "over"
        ? " OVER"
        : link.mode === "left"
          ? " L"
          : link.mode === "right"
            ? " R"
            : "";
  return sequence + " " + direction + detail;
}

export type Badge = { rows: string[]; width: number };
const cache = new WeakMap<PolylineShape, Map<string, Badge>>();
export function passageBadges(design: TrackDesign, spatial = false) {
  const line = getPrimaryPolyline(design);
  if (!line) return;
  const cached = !spatial && cache.get(line);
  if (cached) return cached;
  const map = new Map<string, Badge>();
  passageVisits(line).forEach(({ id, point }, i) => {
    const badge = map.get(id) ?? { rows: [] as string[], width: 0 };
    const label = "P" + passageLabel(point.passage!, i + 1, spatial);
    badge.rows.push(label);
    badge.width = Math.max(badge.width, 14 + label.length * 8);
    map.set(id, badge);
  });
  if (!spatial) cache.set(line, map);
  return map;
}
