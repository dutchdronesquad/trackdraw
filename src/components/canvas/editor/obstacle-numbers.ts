import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import type { PolylineShape, TrackDesign } from "@/lib/types";

// Both panes consume the same immutable design and fitted draft. Only retain
// the last draft per design so drawing a long path doesn't accumulate maps.
const cache = new WeakMap<
  TrackDesign,
  { draft?: PolylineShape; map: ReadonlyMap<string, number> }
>();
export function editorObstacleNumbers(
  design: TrackDesign,
  draft?: PolylineShape
) {
  const cached = cache.get(design);
  if (cached && cached.draft === draft) return cached.map;
  const map = getObstacleNumberMap(design, draft);
  cache.set(design, { draft, map });
  return map;
}
