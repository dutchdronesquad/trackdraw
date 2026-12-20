import { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { TriangleAlert, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "@/components/ui/select";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatMeasurement } from "@/lib/track/units";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import { useEditor } from "@/store/editor";
import { checkPassages, clearFlags } from "@/lib/track/route-passages";
import type { PolylineShape, Shape } from "@/lib/types";

export function PassageFeedback({
  original,
  path,
  shapes,
  scale,
  x,
  y,
  focus,
}: {
  original: PolylineShape;
  path: PolylineShape;
  shapes: Record<string, Shape>;
  scale: number;
  x: number;
  y: number;
  focus: (x: number, y: number) => void;
}) {
  const [base] = useState(original);
  const [margin, setMargin] = useState(0.75);
  const [open, setOpen] = useState(false);
  const t = useTranslations("editor.raceLinePoint");
  const labels = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const measure = (m: number) =>
    formatMeasurement(m, unitSystem, { precision: 2 });
  const { rows, issues, count } = useMemo(
    () => checkPassages(base, path, Object.values(shapes), margin),
    [base, path, shapes, margin]
  );
  if (!rows.length) return null;
  const flags = rows.filter((r) => r.obstacle.kind === "flag");
  const close = flags.filter((r) => r.gap < margin);
  const indices = new Map<string, number>();
  const list = rows
    .map((row) => {
      const kind = row.obstacle.kind,
        number = (indices.get(kind) ?? 0) + 1;
      indices.set(kind, number);
      return { ...row, number };
    })
    .sort(
      (a, b) =>
        Number(issues.has(b.obstacle.id)) - Number(issues.has(a.obstacle.id))
    );
  const first = issues.values().next().value;
  return (
    <>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {rows.map(
          ({ obstacle: o }) =>
            issues.has(o.id) && (
              <div
                key={o.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-500 bg-amber-400/15"
                style={{
                  left: x + o.x * scale,
                  top: y + o.y * scale,
                  width: Math.max(32, scale * 2 * margin),
                  aspectRatio: "1",
                }}
              />
            )
        )}
      </div>
      <div className="absolute top-3 left-1/2 z-10 -translate-x-1/2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full shadow-sm"
            >
              {first ? (
                <>
                  <TriangleAlert className="text-amber-600" />
                  {issues.size === 1
                    ? t(first)
                    : t("changes", { count: issues.size })}
                </>
              ) : (
                <>
                  <Check className="text-emerald-600" />
                  {t("passages", { count })}
                </>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="max-h-[55vh] space-y-2 overflow-auto text-xs">
            <p>{t("passageHint")}</p>
            {flags.length > 0 && (
              <>
                <div className="flex items-center justify-between">
                  {t("clearance")}
                  <Select
                    value={String(margin)}
                    onValueChange={(v) => setMargin(Number(v))}
                  >
                    <SelectTrigger aria-label={t("clearance")} className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[0.5, 0.75, 1, 1.25].map((m) => (
                        <SelectItem key={m} value={String(m)}>
                          {measure(m)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    !close.length ||
                    (original !== path && original.points !== path.points)
                  }
                  onClick={() =>
                    useEditor.getState().setPolylinePoints(
                      path.id,
                      clearFlags(
                        path,
                        close.map((r) => r.obstacle),
                        margin
                      )
                    )
                  }
                >
                  {t("assist")}
                </Button>
              </>
            )}
            {list.map(({ obstacle: o, gap, hits, number }) => {
              const issue = issues.get(o.id);
              return (
                <Button
                  key={o.id}
                  variant="ghost"
                  size="sm"
                  className="flex w-full justify-between text-xs"
                  onClick={() => {
                    setOpen(false);
                    focus(o.x, o.y);
                  }}
                >
                  <span>
                    {o.name || getShapeKindLabel(o.kind, labels) + " " + number}
                  </span>
                  <span className={issue ? "text-amber-600" : ""}>
                    {issue && issue !== "close"
                      ? t(issue)
                      : o.kind === "flag"
                        ? measure(gap)
                        : t("passages", { count: hits.length })}
                  </span>
                </Button>
              );
            })}
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}
