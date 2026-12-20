import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { MeasurementNum } from "@/components/inspector/shared";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement, metersToFeet } from "@/lib/track/units";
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
  rail: boolean
) {
  const w = element.offsetWidth,
    h = element.offsetHeight;
  const left = rail ? (x + w + 24 <= width ? x + 20 : x - w - 20) : x - w / 2;
  const top = rail ? y - h / 2 : y + h + 26 <= height ? y + 20 : y - h - 20;
  element.style.transform = `translate(${Math.round(Math.max(6, Math.min(width - w - 6, left)))}px,${Math.round(Math.max(6, Math.min(height - h - 6, top)))}px)`;
}

type Props = {
  path: PolylineShape;
  idx: number;
  mobile: boolean;
  anchor?: { x: number; y: number; width: number; height: number };
  railRef?: RefObject<HTMLDivElement | null>;
  previous?: number;
};
export function RaceLinePointMenu({
  path,
  idx,
  mobile,
  anchor,
  railRef,
  previous,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const t = useTranslations("editor.raceLinePoint");
  const labels = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const design = useEditor((state) => state.track.design);
  const update = useEditor((state) => state.updatePolylinePoint);
  const remove = useEditor((state) => state.removePolylinePoint);
  const point = path.points[idx];
  const z = point?.z ?? 0;
  const color = raceLinePalette(path)(z);
  const snap = useMemo(
    () =>
      point ? snapOpeningHeight(point, Object.values(design.shapeById)) : null,
    [point, design]
  );
  const obstacle = snap && Math.abs(z - snap.z) < 0.001 ? snap.shape : null;
  const number = useMemo(
    () => (obstacle ? getObstacleNumberMap(design).get(obstacle.id) : null),
    [design, obstacle]
  );
  const limit = Math.max(
    5,
    Math.ceil(Math.max(z, previous ?? 0, ...path.points.map((p) => p.z ?? 0)))
  );
  const measure = (value: number) =>
    formatMeasurement(value, unitSystem, { precision: 2 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!anchor || !node || mobile) return;
    positionPointMenu(
      node,
      anchor.x,
      anchor.y,
      anchor.width,
      anchor.height,
      false
    );
  }, [anchor, mobile, obstacle]);
  if (!point || path.locked) return null;
  const change = (height: number) =>
    update(path.id, idx, { z: Math.max(0, +height.toFixed(2)) });
  const action = "size-11 lg:size-8 shrink-0 rounded-lg hover:bg-muted";
  const surface =
    "bg-popover/95 text-popover-foreground flex items-center gap-1 rounded-xl border p-1 shadow-lg backdrop-blur";
  const caption = obstacle && (
    <div className="max-w-40 truncate text-xs font-normal">
      {number} {obstacle.name || getShapeKindLabel(obstacle.kind, labels)}
    </div>
  );
  const rail = railRef && (
    <div className="flex items-center gap-2 px-2 py-1">
      <div className="border-muted-foreground/50 relative my-2 h-24 w-7 border-l-2 text-[10px] tabular-nums">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className="absolute left-0 -translate-y-1/2 border-l pl-1"
            style={{ top: (5 - i) * 20 + "%" }}
          >
            {unitSystem === "metric"
              ? +((limit * i) / 5).toFixed(1)
              : +metersToFeet((limit * i) / 5).toFixed(1)}
          </span>
        ))}
        {previous !== undefined && (
          <span
            title={t("previous", { height: measure(previous) })}
            className="absolute -left-2 w-10 border-t border-dashed border-current"
            style={{ bottom: (previous / limit) * 100 + "%" }}
          />
        )}
        <span
          style={{ bottom: (z / limit) * 100 + "%", background: color }}
          className="absolute -left-[7px] size-3 translate-y-1/2 rounded-full border-2 border-white shadow"
        />
      </div>
      <div className="min-w-16 text-lg font-semibold tabular-nums">
        {measure(z)}
        {caption}
      </div>
    </div>
  );
  const controls = (
    <div className="flex items-center gap-1">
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
      <span className="size-2 rounded-full" style={{ background: color }} />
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
      <div className="bg-border h-6 w-px" />
      <Button
        size="icon"
        variant="ghost"
        className={action + " text-destructive"}
        aria-label={t("delete")}
        disabled={path.points.length <= 2}
        onClick={() => remove(path.id, idx)}
      >
        <Trash2 />
      </Button>
    </div>
  );
  return (
    <>
      {(!mobile || railRef) && (
        <div
          ref={railRef ?? ref}
          className={surface + " absolute top-0 left-0 z-30 flex-col"}
          role="group"
          aria-label={t("label", { index: idx + 1 })}
        >
          {rail}
          {!mobile && controls}
          {!railRef && caption}
        </div>
      )}
      {mobile && (
        <div
          className={surface + " fixed left-1/2 z-30 -translate-x-1/2 flex-col"}
          style={{ bottom: "calc(5.15rem + env(safe-area-inset-bottom))" }}
          role="group"
          aria-label={t("label", { index: idx + 1 })}
        >
          {controls}
          {!railRef && caption}
        </div>
      )}
    </>
  );
}
