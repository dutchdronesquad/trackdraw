import { DiveDirection } from "./DiveDirection";
import { useMemo } from "react";
import { Minus, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { MeasurementNum } from "@/components/inspector/shared";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement } from "@/lib/track/units";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import { raceLinePalette } from "@/lib/track/race-line-color";
import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import { snapOpeningHeight } from "@/lib/track/race-line-points";
import type { PolylineShape } from "@/lib/types";
import { useEditor } from "@/store/editor";

type Props = {
  path: PolylineShape;
  idx: number;
  mobile: boolean;
  previous?: number;
};
export function RaceLinePointMenu({ path, idx, mobile, previous }: Props) {
  const t = useTranslations("editor.raceLinePoint");
  const actions = useTranslations("common.actions");
  const labels = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const design = useEditor((state) => state.track.design);
  const update = useEditor((state) => state.updatePolylinePoint);
  const remove = useEditor((state) => state.removePolylinePoint);
  const point = path.points[idx];
  const z = point?.z ?? 0;
  const palette = useMemo(() => raceLinePalette(path), [path]);
  const color = palette(z);
  const snap = useMemo(
    () =>
      point && !point.passage
        ? snapOpeningHeight(point, Object.values(design.shapeById))
        : null,
    [point, design]
  );
  const obstacle = point?.passage
    ? design.shapeById[point.passage.obstacleId]
    : snap && Math.abs(z - snap.z) < 0.001
      ? snap.shape
      : null;
  const number = useMemo(
    () => (obstacle ? getObstacleNumberMap(design).get(obstacle.id) : null),
    [design, obstacle]
  );
  const measure = (value: number) =>
    formatMeasurement(value, unitSystem, { precision: 2 });
  if (!point || path.locked) return null;
  const change = (height: number) =>
    update(path.id, idx, { z: Math.max(0, +height.toFixed(2)) });
  const action = "size-11 lg:size-8 shrink-0 rounded-lg hover:bg-muted";

  const heading = obstacle
    ? [number, obstacle.name || getShapeKindLabel(obstacle.kind, labels)]
        .filter(Boolean)
        .join(" · ")
    : t("waypoint", { index: idx + 1 });
  return (
    <div
      role="group"
      aria-label={t("label", { index: idx + 1 })}
      className={
        "@container pointer-events-none absolute inset-x-2 z-30 " +
        (mobile ? "" : "bottom-14")
      }
      style={
        mobile
          ? { bottom: "calc(5.15rem + env(safe-area-inset-bottom))" }
          : undefined
      }
    >
      <div className="bg-popover text-popover-foreground pointer-events-auto mx-auto grid max-w-sm grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 rounded-xl border p-1.5 shadow-lg @min-[43rem]:flex @min-[43rem]:w-fit @min-[43rem]:max-w-full @min-[43rem]:gap-3">
        <div className="flex min-w-0 items-center gap-2 pl-1.5">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ background: color }}
          />
          <div className="min-w-0 @min-[43rem]:max-w-40">
            <div className="truncate text-xs font-semibold" title={heading}>
              {heading}
            </div>
            {previous !== undefined && Math.abs(previous - z) > 0.005 && (
              <div className="text-muted-foreground hidden truncate text-[11px] tabular-nums @min-[43rem]:block">
                {t("previous", { height: measure(previous) })}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <span className="text-muted-foreground hidden min-w-0 flex-1 truncate pr-1 text-xs @min-[43rem]:block">
            {t("heightLabel")}
          </span>
          <Button
            size="icon"
            variant="ghost"
            className={action}
            aria-label={t("lower")}
            disabled={z <= 0}
            onClick={(e) => change(z - (e.shiftKey ? 0.5 : 0.1))}
          >
            <Minus />
          </Button>

          <div className="w-14">
            <MeasurementNum
              key={idx}
              valueMeters={z}
              unitSystem={unitSystem}
              ariaLabel={t("height")}
              minMeters={0}
              onChange={change}
            />
          </div>
          <span className="text-xs">
            {unitSystem === "metric" ? "m" : "ft"}
          </span>
          <Button
            size="icon"
            variant="ghost"
            className={action}
            aria-label={t("raise")}
            onClick={(e) => change(z + (e.shiftKey ? 0.5 : 0.1))}
          >
            <Plus />
          </Button>
        </div>

        <DiveDirection path={path} idx={idx} inline />
        <div className="flex items-center border-l pl-0.5">
          <Button
            size="icon"
            variant="ghost"
            className={action + " text-muted-foreground hover:text-destructive"}
            aria-label={t("delete")}
            disabled={path.points.length <= 2}
            onClick={() => remove(path.id, idx)}
          >
            <Trash2 />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className={action}
            aria-label={actions("close")}
            onClick={() => useEditor.getState().setVertexSelection(null)}
          >
            <X />
          </Button>
        </div>
      </div>
    </div>
  );
}
