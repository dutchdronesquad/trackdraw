import {
  createContext,
  useContext,
  useState,
  useMemo,
  useEffect,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { useEditor } from "@/store/editor";
import { generateRaceLineDraft } from "@/lib/track/generated-route";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { getSmoothRouteLength } from "@/lib/track/overlay-prep";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement } from "@/lib/track/units";
import type { PolylineShape, TrackDesign } from "@/lib/types";

function suggest(
  design: TrackDesign,
  target?: PolylineShape,
  order?: string[],
  flipped = new Set<string>()
) {
  // Keep the project order intact, including non-route items in the report.
  const sorted = order ? { ...design, shapeOrder: order } : design;
  const { draft, report } = generateRaceLineDraft(sorted, flipped);
  if (!draft) return null;
  const path: PolylineShape = { ...draft, id: target?.id ?? "suggestion" };
  let min = Infinity,
    max = -Infinity;
  for (const p of path.points) {
    min = Math.min(min, p.z ?? 0);
    max = Math.max(max, p.z ?? 0);
  }
  return {
    design,
    target,
    flipped,
    report,
    path,
    min,
    max,
    length: getSmoothRouteLength(path),
    points: getPolyline2DDerived(path)
      .smoothPoints.map((p) => p.x + "," + p.y)
      .join(" "),
  };
}
type Preview = NonNullable<ReturnType<typeof suggest>>;
interface Controls {
  preview: Preview | null;
  start: (target?: PolylineShape) => void;
  discard: () => void;
  accept: () => void;
  reorder: (ids: string[]) => void;
  flip: (id: string) => void;
  showMap: () => void;
  review: () => void;
}
const Context = createContext<Controls | null>(null);
export const useRouteSuggestion = () => useContext(Context);
// Canvas shape nodes only need to change when entering or leaving a preview.
const HiddenLine = createContext<string | null>(null);
export const useHiddenLine = () => useContext(HiddenLine);

export function useSuggestionMetrics(preview: Preview) {
  const { unitSystem } = useMeasurementUnitSystem();
  const t = useTranslations("inspector.routeNumbering.generate");
  const fmt = (n: number) => formatMeasurement(n, unitSystem, { precision: 1 });
  return {
    length: fmt(preview.length),
    height: fmt(preview.min) + " – " + fmt(preview.max),
    count: t("obstacles", {
      count: preview.report.supportedObstacleIds.length,
    }),
  };
}

export function RouteSuggestionProvider({
  children,
  design,
  showMap,
  review,
  visible = true,
}: {
  children: ReactNode;
  design: TrackDesign;
  showMap: () => void;
  review: () => void;
  visible?: boolean;
}) {
  const t = useTranslations("inspector.routeNumbering.generate");
  const [preview, setPreview] = useState<Preview | null>(null);
  if (preview && (design !== preview.design || !visible)) setPreview(null);
  const active = !!preview;
  useEffect(() => {
    if (!active) return;
    function cancel(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        setPreview(null);
      }
    }
    window.addEventListener("keydown", cancel, true);
    return () => window.removeEventListener("keydown", cancel, true);
  }, [active]);
  const value = useMemo<Controls>(() => {
    function update(order: string[], flipped: Set<string>) {
      if (!preview) return;
      const next = suggest(
        preview.design,
        preview.target,
        [...order, ...preview.report.unsupportedShapeIds],
        flipped
      );
      if (next) setPreview(next);
      else toast.error(t("errors.noObstacles"));
    }
    return {
      preview,
      showMap,
      review,
      start(target) {
        const design = useEditor.getState().track.design;
        if (
          target
            ? target.locked || design.shapeById[target.id] !== target
            : design.shapeOrder.some(
                (id) => design.shapeById[id]?.kind === "polyline"
              )
        )
          return;
        const next = suggest(design, target);
        if (!next) {
          toast.error(t("errors.noObstacles"));
          return;
        }
        useEditor.getState().setActiveTool("select");
        setPreview(next);
        showMap();
      },
      discard: () => setPreview(null),
      accept() {
        const editor = useEditor.getState();
        if (!preview || editor.track.design !== preview.design) return;
        const { target, path } = preview;
        let id: string;
        if (target) {
          if (target.locked) return;
          id = target.id;
          editor.updateShape(id, {
            points: path.points,
            closed: false,
            smooth: true,
            showArrows: true,
            leadIn: undefined,
            startFinishId: undefined,
            meta: { ...target.meta, ...path.meta },
          });
        } else {
          const { id: _id, ...draft } = path;
          id = editor.addShape(draft);
        }
        setPreview(null);
        editor.setSelection([id]);
        toast.success(t("success"));
      },
      reorder(order) {
        if (preview) update(order, preview.flipped);
      },
      flip(id) {
        if (!preview) return;
        const flipped = new Set(preview.flipped);
        if (!flipped.delete(id)) flipped.add(id);
        update(preview.report.supportedObstacleIds, flipped);
      },
    };
  }, [preview, t, showMap, review]);
  return (
    <Context.Provider value={value}>
      <HiddenLine.Provider value={preview?.path.id ?? null}>
        {children}
      </HiddenLine.Provider>
    </Context.Provider>
  );
}
