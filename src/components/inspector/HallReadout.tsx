import { useTranslations } from "use-intl";
import { getHeadroom } from "@/lib/track/headroom";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { PolylineShape } from "@/lib/types";
import { TriangleAlert } from "lucide-react";

export function HallReadout({
  line,
  ceiling,
  unitSystem,
}: {
  line: PolylineShape;
  ceiling: number;
  unitSystem: MeasurementUnitSystem;
}) {
  const t = useTranslations("inspector.polyline");
  const hall = getHeadroom(line, ceiling);
  if (!hall) return null;
  const measure = (m: number) =>
    formatMeasurement(m, unitSystem, { precision: 2 });
  return (
    <section className="space-y-1.5 border-t pt-3 text-xs tabular-nums">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-semibold">{t("hall")}</h4>
        <span className="text-muted-foreground">
          {t("ceiling")} {measure(ceiling)}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span>
          {t("highest")} {measure(hall.height)}
        </span>
        <span
          className={
            hall.warning
              ? "text-destructive inline-flex items-center gap-1 font-semibold"
              : "font-medium text-emerald-700 dark:text-emerald-400"
          }
        >
          {hall.warning && (
            <TriangleAlert
              className="size-3.5"
              aria-label={t("ceilingWarning")}
            />
          )}
          {t(hall.free < 0 ? "aboveCeiling" : "headroom", {
            distance: measure(Math.abs(hall.free)),
          })}
        </span>
      </div>
    </section>
  );
}
