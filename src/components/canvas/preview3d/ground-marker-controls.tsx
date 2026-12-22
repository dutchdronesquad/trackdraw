import { Triangle } from "lucide-react";
import { OverlayToggle } from "./overlay-toggle";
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

import { useEditor } from "@/store/editor";
import { selectDesignShapes } from "@/store/selectors";
import { usePresentationStore } from "@/store/presentation";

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

export function GroundMarkerSettings({ drawer }: { drawer?: boolean }) {
  const t = useTranslations("editor.preview3dOverlay.groundMarkers");
  const shapes = useEditor(selectDesignShapes);
  const mode = usePresentationStore((state) => state.groundMarkers);
  const setMode = usePresentationStore((state) => state.setGroundMarkers);
  const setRoute = usePresentationStore((state) => state.setGroundMarkerRoute);
  const routes = useRaceLines(shapes);
  const { designId, route } = useGroundMarkerRoute(routes);
  return (
    <div className={drawer ? "" : "flex items-center"}>
      <OverlayToggle
        drawer={drawer}
        icon={Triangle}
        label={t("label")}
        disabled={!routes.length}
        pressed={!!routes.length && mode === "auto"}
        onChange={(on) => setMode(on ? "auto" : "off")}
      />
      {mode === "auto" && routes.length > 1 && route ? (
        <Select
          value={route.id}
          onValueChange={(routeId) => setRoute({ designId, routeId })}
        >
          <SelectTrigger
            aria-label={t("raceLine")}
            className={drawer ? "w-full" : "w-5 border-0 px-0 shadow-none"}
          >
            <span className={drawer ? "" : "sr-only"}>
              <SelectValue />
            </span>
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
    </div>
  );
}
