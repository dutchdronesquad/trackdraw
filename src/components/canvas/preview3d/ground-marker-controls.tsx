import { useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deriveGroundMarkers,
  type GroundMarkerPreview,
} from "@/lib/track/ground-markers";
import type { FieldSpec, PolylineShape, Shape } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useEditor } from "@/store/editor";
import { selectDesignShapes } from "@/store/selectors";
import {
  usePresentationStore,
  type GroundMarkerMode,
} from "@/store/presentation";

function useRaceLines(shapes: readonly Shape[]) {
  return useMemo(
    () =>
      shapes.filter(
        (shape): shape is PolylineShape =>
          shape.kind === "polyline" && shape.points.length >= 2
      ),
    [shapes]
  );
}

/** The Race Line that Auto uses: the one picked for this design, else the first. */
function useGroundMarkerRoute(routes: PolylineShape[]) {
  const designId = useEditor((state) => state.track.design.id);
  const choice = usePresentationStore((state) => state.groundMarkerRoute);
  const picked =
    choice?.designId === designId
      ? routes.find(({ id }) => id === choice.routeId)
      : undefined;
  return { designId, route: picked ?? routes[0] };
}

export function useGroundMarkerPreview(
  shapes: readonly Shape[],
  field: FieldSpec
): { route?: PolylineShape; preview?: GroundMarkerPreview } {
  const mode = usePresentationStore((state) => state.groundMarkers);
  const routes = useRaceLines(shapes);
  const { route } = useGroundMarkerRoute(routes);
  const active = mode === "auto" ? route : undefined;
  const preview = useMemo(
    () =>
      active ? deriveGroundMarkers(active, [...shapes], field) : undefined,
    [active, field, shapes]
  );
  return { route: active, preview };
}

function routeLabel(
  t: ReturnType<typeof useTranslations>,
  route: PolylineShape,
  index: number
) {
  return route.name
    ? t("namedRoute", { number: index + 1, name: route.name })
    : t("route", { number: index + 1 });
}

const MODES: Array<{ mode: GroundMarkerMode; key: "off" | "auto" }> = [
  { mode: "off", key: "off" },
  { mode: "auto", key: "auto" },
];

/**
 * Off or Auto, with the Race Line and what the preview found. Reads the
 * design itself, so the 3D View menu and the mobile View panel share it.
 */
export function GroundMarkerSettings({
  variant,
}: {
  variant: "overlay" | "drawer";
}) {
  const t = useTranslations("editor.preview3dOverlay.groundMarkers");
  const shapes = useEditor(selectDesignShapes);
  const field = useEditor((state) => state.track.design.field);
  const mode = usePresentationStore((state) => state.groundMarkers);
  const setMode = usePresentationStore((state) => state.setGroundMarkers);
  const setRoute = usePresentationStore((state) => state.setGroundMarkerRoute);
  const routes = useRaceLines(shapes);
  const { designId, route } = useGroundMarkerRoute(routes);
  const { preview } = useGroundMarkerPreview(shapes, field);
  const overlay = variant === "overlay";
  const muted = overlay ? "text-sky-50/65" : "text-muted-foreground";

  const status = preview
    ? preview.limited
      ? t("limit")
      : preview.markers.length
        ? t("count", { count: preview.markers.length })
        : t("empty")
    : null;
  const gaps = [
    preview && preview.omissions.nearPass > 0 ? t("nearPass") : null,
    preview && preview.omissions.elevation > 0 ? t("elevation") : null,
  ].filter(Boolean);

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label={t("label")}
        className={cn(
          "grid grid-cols-2 gap-0.5 p-0.5",
          overlay
            ? "rounded-lg bg-white/8"
            : "border-border/70 bg-sidebar/90 h-11 rounded-lg border"
        )}
      >
        {MODES.map(({ mode: option, key }) => {
          const selected = mode === option;
          const disabled = option === "auto" && routes.length === 0;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => setMode(option)}
              className={cn(
                "flex cursor-pointer items-center justify-center rounded-md text-xs font-medium transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45",
                overlay
                  ? cn(
                      "h-7 focus-visible:ring-2 focus-visible:ring-sky-200/60",
                      selected
                        ? "bg-white/16 text-white"
                        : "text-sky-50/70 hover:text-white"
                    )
                  : cn(
                      "focus-visible:ring-ring/50 focus-visible:ring-2",
                      selected
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )
              )}
            >
              {t(key)}
            </button>
          );
        })}
      </div>
      {routes.length === 0 ? (
        <p className={cn("text-xs", muted)}>{t("noRoute")}</p>
      ) : null}
      {mode === "auto" && route ? (
        <>
          {routes.length > 1 ? (
            <Select
              value={route.id}
              onValueChange={(routeId) => setRoute({ designId, routeId })}
            >
              <SelectTrigger
                aria-label={t("raceLine")}
                className={cn(
                  "w-full text-xs",
                  overlay
                    ? "h-8 border-white/12 bg-transparent text-sky-50/92"
                    : "h-11"
                )}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {routes.map((item, index) => (
                  <SelectItem key={item.id} value={item.id}>
                    {routeLabel(t, item, index)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          {status ? (
            <p role="status" className={cn("text-xs", muted)}>
              {routes.length > 1
                ? status
                : `${routeLabel(t, route, 0)}, ${status}`}
            </p>
          ) : null}
          {gaps.map((gap) => (
            <p key={gap} className={cn("text-xs", muted)}>
              {gap}
            </p>
          ))}
          {/* The desktop View menu shows this as its footer. */}
          {!overlay ? (
            <p className={cn("text-xs", muted)}>{t("projection")}</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
