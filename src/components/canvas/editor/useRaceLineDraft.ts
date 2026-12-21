import { useMemo } from "react";
import { useEditor } from "@/store/editor";
import { selectDesignShapes } from "@/store/selectors";
import { assistRaceLine } from "@/lib/track/assist-race-line";
import type { PolylineShape, Shape } from "@/lib/types";

// Split view uses the same fitted points as the 2D preview. Cursor and
// camera changes must not invalidate the fit.
const cache = new WeakMap<
  PolylineShape["points"],
  { shapes: Shape[]; line: PolylineShape }
>();
export function useRaceLineDraft(enabled: boolean) {
  const points = useEditor((s) =>
    enabled && s.ui.activeTool === "polyline" ? s.ui.draftPath : null
  );
  const closed = useEditor((s) => s.ui.draftForceClosed);
  const id = useEditor((s) => s.ui.draftSourceShapeId);
  const source = useEditor((s) =>
    id ? s.track.design.shapeById[id] : undefined
  );
  const shapes = useEditor(selectDesignShapes);
  return useMemo(() => {
    if (!points || points.length < 2) return null;
    const cached = cache.get(points);
    if (
      cached?.shapes === shapes &&
      cached.line.id === (id ?? "") &&
      cached.line.closed === closed
    )
      return cached.line;
    const line: PolylineShape = {
      kind: "polyline",
      id: id ?? "",
      x: 0,
      y: 0,
      rotation: 0,
      closed,
      smooth: true,
      color: "#3b82f6",
      points: assistRaceLine(
        points,
        closed,
        shapes,
        source?.kind === "polyline" ? source : null
      ),
    };
    cache.set(points, { shapes, line });
    return line;
  }, [points, closed, id, source, shapes]);
}
