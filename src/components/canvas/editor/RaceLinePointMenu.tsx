import { DiveDirection } from "./DiveDirection";
import { useMemo, type RefObject } from "react";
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

export function positionPointMenu(
  element: HTMLDivElement,
  x: number,
  y: number,
  width: number,
  height: number,
  preferLeft: boolean
) {
  const w = element.offsetWidth,
    h = element.offsetHeight;
  const placeLeft = (preferLeft && x > w + 24) || x + w + 24 > width;
  const left = placeLeft ? x - w - 20 : x + 20;
  const top = y - h / 2;
  element.style.transform = `translate(${Math.round(Math.max(6, Math.min(width - w - 6, left)))}px,${Math.round(Math.max(6, Math.min(height - h - 6, top)))}px)`;
}

type Props = {
  path: PolylineShape;
  idx: number;
  mobile: boolean;
  railRef: RefObject<HTMLDivElement | null>;
  previous?: number;
};
export function RaceLinePointMenu({
  path,
  idx,
  mobile,
  railRef,
  previous,
}: Props) {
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
      key={mobile ? "mobile" : "projected"}
      ref={mobile ? undefined : railRef}
      role="group"
      aria-label={t("label", { index: idx + 1 })}
      className={
        "bg-popover text-popover-foreground z-30 flex w-64 max-w-[calc(100%-1rem)] flex-col gap-2 rounded-xl border p-2 shadow-lg " +
        (mobile ? "fixed left-1/2 -translate-x-1/2" : "absolute top-0 left-0")
      }
      style={
        mobile
          ? { bottom: "calc(5.15rem + env(safe-area-inset-bottom))" }
          : undefined
      }
    >
      <div className="flex items-center gap-1">
        <span
          className="mx-1.5 size-2.5 shrink-0 rounded-full"
          style={{ background: color }}
        />
        <span
          className="min-w-0 flex-1 truncate text-sm font-semibold"
          title={heading}
        >
          {heading}
        </span>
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
      <DiveDirection path={path} idx={idx} inline />
      <div className="flex items-center gap-1">
        <span className="text-muted-foreground min-w-0 flex-1 truncate pl-1 text-xs">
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
        <span className="text-xs">{unitSystem === "metric" ? "m" : "ft"}</span>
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
      {previous !== undefined && Math.abs(previous - z) > 0.005 && (
        <span className="text-muted-foreground px-1 pb-1 text-xs tabular-nums">
          {t("previous", { height: measure(previous) })}
        </span>
      )}
    </div>
  );
}
