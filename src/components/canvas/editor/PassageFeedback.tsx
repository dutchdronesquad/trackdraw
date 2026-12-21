import { useTrackCheck } from "@/components/editor/TrackCheck";
import { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import {
  TriangleAlert,
  Check,
  ChevronDown,
  LocateFixed,
  Route,
} from "lucide-react";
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
import { cn } from "@/lib/utils";
import { formatMeasurement } from "@/lib/track/units";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import { useEditor } from "@/store/editor";
import { checkPassages, clearFlags } from "@/lib/track/route-passages";
import type { PolylineShape, Shape } from "@/lib/types";

export function PassageFeedback({
  top,
  inlineWithLabels,
  original,
  path,
  shapes,
  scale,
  x,
  y,
  focus,
}: {
  top: number;
  inlineWithLabels: boolean;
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
  const check = useTrackCheck();
  const shared = check?.path === path ? check.passages : undefined;
  const reference = check?.path?.id === path.id ? (check.base ?? base) : base;
  const clearance = check?.margin ?? margin;
  const result = useMemo(
    () =>
      shared ??
      checkPassages(reference, path, Object.values(shapes), clearance),
    [shared, reference, path, shapes, clearance]
  );
  const { rows, issues, count } = result;
  if (!rows.length) return null;
  const first = issues.values().next().value;
  const summary = first
    ? Array.from(issues.values()).every((issue) => issue === first)
      ? first === "close" && issues.size > 1
        ? t("flagsClose")
        : t(first)
      : t("mixed")
    : t("passages", { count });

  return (
    <>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from(issues.keys(), (id) => {
          const o = shapes[id];
          return (
            <div
              key={o.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-500 bg-amber-400/15"
              style={{
                left: x + o.x * scale,
                top: y + o.y * scale,
                width: Math.max(32, scale * 2 * clearance),
                aspectRatio: "1",
              }}
            />
          );
        })}
      </div>
      {!check && (
        <div
          style={{ top }}
          className={cn(
            "absolute left-1/2 z-10 -translate-x-1/2",
            inlineWithLabels
              ? "max-w-[28%] -translate-y-1"
              : "max-w-[calc(100%-1rem)]"
          )}
        >
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "border-border bg-card text-foreground data-[state=open]:bg-muted max-w-full rounded-full shadow-sm [&[data-state=open]>svg:last-child]:rotate-180",
                  inlineWithLabels
                    ? "h-[34px] gap-2 px-3 text-[13px]"
                    : "h-9 gap-2 px-3"
                )}
              >
                {first ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900 tabular-nums dark:bg-amber-400/15 dark:text-amber-300">
                    <TriangleAlert />
                    {issues.size}
                  </span>
                ) : count > 0 ? (
                  <Check className="text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Route className="text-muted-foreground" />
                )}
                <span className="truncate">{summary}</span>
                <ChevronDown className="text-muted-foreground transition-transform" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              aria-label={t("review")}
              sideOffset={8}
              collisionPadding={12}
              className="max-h-[min(60dvh,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-1.5rem)] space-y-3 overflow-y-auto p-3 text-xs"
            >
              {open && (
                <PassageDetails
                  result={result}
                  margin={margin}
                  setMargin={setMargin}
                  focus={(x, y) => {
                    setOpen(false);
                    focus(x, y);
                  }}
                  path={path}
                  disabled={
                    original !== path && original.points !== path.points
                  }
                />
              )}
            </PopoverContent>
          </Popover>
        </div>
      )}
    </>
  );
}

export function PassageDetails({
  result,
  margin,
  setMargin,
  focus,
  path,
  disabled,
  compact,
}: {
  result: ReturnType<typeof checkPassages>;
  margin: number;
  setMargin: (v: number) => void;
  focus: (x: number, y: number) => void;
  path: PolylineShape;
  disabled: boolean;
  compact?: boolean;
}) {
  const { rows, issues } = result;
  const first = issues.size > 0;
  const t = useTranslations("editor.raceLinePoint");
  const labels = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const measure = (m: number) =>
    formatMeasurement(m, unitSystem, { precision: 2 });
  // Keep the list and its labels out of the drag path until the user opens it.
  const indices = new Map<string, number>();
  const list = rows.map((row) => {
    const kind = row.obstacle.kind;
    const number = (indices.get(kind) ?? 0) + 1;
    indices.set(kind, number);
    return { ...row, number, issue: issues.get(row.obstacle.id) };
  });
  const flags = list.filter((row) => row.obstacle.kind === "flag");
  const close = flags.filter((row) => row.gap < margin);
  function renderRow({
    obstacle,
    gap,
    hits,
    number,
    issue,
  }: (typeof list)[number]) {
    const label =
      obstacle.name?.trim() ||
      getShapeKindLabel(obstacle.kind, labels) + " " + number;
    return (
      <Button
        key={obstacle.id}
        variant="ghost"
        size="sm"
        className="hover:bg-muted hover:text-foreground h-auto min-h-10 w-full justify-start gap-2 px-2 text-left whitespace-normal"
        onClick={() => {
          focus(obstacle.x, obstacle.y);
        }}
      >
        {issue && (
          <TriangleAlert className="text-amber-700 dark:text-amber-400" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate">{label}</span>
          {issue && (
            <span className="block font-normal text-amber-800 dark:text-amber-300">
              {t(issue)}
            </span>
          )}
        </span>
        <span className="text-muted-foreground shrink-0 font-normal tabular-nums">
          {obstacle.kind === "flag"
            ? measure(gap)
            : t("passages", { count: hits.length })}
        </span>
        <LocateFixed className="text-muted-foreground" />
      </Button>
    );
  }
  return (
    <>
      {" "}
      {compact === undefined && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">
            {first ? t("changes", { count: issues.size }) : t("review")}
          </h3>
          <p className="text-muted-foreground leading-relaxed">
            {t("focusHint")}
          </p>
        </div>
      )}
      {first && (
        <div className="divide-border divide-y">
          {list.filter((row) => row.issue).map(renderRow)}
        </div>
      )}
      {compact ? (
        <p className="text-muted-foreground">
          {t("passages", { count: result.count })}
        </p>
      ) : (
        <>
          {flags.length > 0 && (
            <div className="space-y-2 border-t pt-3">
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
              {close.length > 0 && (
                <Button
                  className="w-full"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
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
              )}
            </div>
          )}
          {(first || compact !== undefined) && list.length > issues.size ? (
            <details className="group border-t pt-2">
              <summary className="hover:bg-muted flex min-h-9 cursor-pointer list-none items-center justify-between rounded-md px-2 font-medium">
                {t("otherObstacles")}
                <ChevronDown className="size-4 group-open:rotate-180" />
              </summary>
              {list.filter((row) => !row.issue).map(renderRow)}
            </details>
          ) : (
            !first && list.map(renderRow)
          )}
          <p className="text-muted-foreground border-t pt-2 leading-relaxed">
            {t("passageHint")}
          </p>
        </>
      )}
    </>
  );
}
