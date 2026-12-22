import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  ScanLine,
  MoreHorizontal,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useClearance } from "@/components/editor/Clearance";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { useEditor } from "@/store/editor";
import { useUndoRedo } from "@/hooks/editor/useUndoRedo";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import { formatMeasurement } from "@/lib/track/units";
import { getTimingMarkerMeta } from "@/lib/track/timing";
import { normalizeInventoryProfile } from "@/lib/planning/inventory";
import { clearFlags, checkPassages } from "@/lib/track/route-passages";
import { categories, type Finding } from "@/lib/track/track-check";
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
import { cn } from "@/lib/utils";
import { InspectorActionButton } from "./InspectorActionButton";
import { getIssueLabel } from "./check-labels";

function useLabels() {
  const t = useTranslations("inspector.trackCheck"),
    inspector = useTranslations("inspector"),
    labels = useTranslations("shapes") as unknown as Translate,
    pass = useTranslations("editor.raceLinePoint");
  const { unitSystem } = useMeasurementUnitSystem();
  const measure = (v: number) =>
    formatMeasurement(v, unitSystem, { precision: 2 });
  const check = useTrackCheck()!;
  const report = check.report;
  function describe(item: Finding) {
    const { target, issue, passage, waypoint, route } = item;
    const name =
      target?.name?.trim() ||
      (target
        ? [
            getShapeKindLabel(target.kind, labels),
            report?.numbers.get(target.id),
          ].join(" ")
        : "");
    let title = issue ? getIssueLabel(issue, target, inspector, labels) : name;
    let detail = name;
    if (item.state === "excluded") detail = t("off");
    if (issue?.type === "off-route")
      title = t(item.state === "confirm" ? "flag" : "outside", { name });
    if (passage) title = t("pass", { problem: pass(passage), name });
    if (item.distance !== undefined && Number.isFinite(item.distance))
      detail = t(passage === "close" ? "gap" : "distance", {
        distance: measure(item.distance),
        target: measure(check.margin),
      });
    if (waypoint !== undefined) {
      detail = t("step", { index: waypoint + 1 });
      const p = route?.points[waypoint],
        prev =
          route?.points[waypoint - 1] ??
          (route?.closed ? route.points.at(-1) : undefined);
      if (
        issue?.type === "route-warning" &&
        issue.warningKind === "steep" &&
        p &&
        prev
      ) {
        const run = Math.hypot(p.x - prev.x, p.y - prev.y);
        if (run > 0)
          detail = t("grade", {
            index: waypoint + 1,
            grade: Math.round((100 * ((p.z ?? 0) - (prev.z ?? 0))) / run),
          });
      }
    }
    if (issue?.type === "inventory-shortage") {
      const stock = normalizeInventoryProfile(report?.design.inventory)[
        issue.inventoryKind
      ];
      detail = t("stockDetail", { stock, required: stock + issue.missing });
    }
    if (
      issue?.type === "timing" &&
      issue.timingIssueType === "missing-start-finish" &&
      !target
    )
      detail = t("setRoleHint");
    return { title, detail };
  }
  return { describe, measure, check, t, pass };
}

const focus =
  "rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring outline-none";
function toggleException(item: Finding) {
  const editor = useEditor.getState();
  const flag = item.target && editor.track.design.shapeById[item.target.id];
  if (flag?.kind !== "flag" || flag.locked) return;
  const meta = { ...flag.meta };
  if (item.state === "excluded") delete meta.notOnRoute;
  else meta.notOnRoute = true;
  editor.updateShape(flag.id, { meta });
}

type Row = { id: string; item?: Finding; label?: string };
function CheckRows({ rows }: { rows: Row[] }) {
  const { check, t, describe } = useLabels();
  const drawing = useEditor((s) => s.ui.activeTool === "polyline");
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(check.getScroll());
  const [returnId] = useState(check.returnTo);
  useLayoutEffect(() => {
    if (!returnId) return;
    const buttons = Array.from(
      ref.current?.querySelectorAll<HTMLButtonElement>("button") ?? []
    );
    const target =
      buttons.find((b) => b.dataset.checkId === returnId) ?? buttons[0];
    target?.focus({ preventScroll: true });
  }, [returnId]);
  const [height, setHeight] = useState(900);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollTop = check.getScroll();
    if (rows.length <= 50 || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeight(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, [check, rows.length]);
  const virtual = rows.length > 50;
  const start = virtual ? Math.max(0, Math.floor(top / 56) - 4) : 0;
  const end = virtual ? Math.ceil((top + height) / 56) + 4 : rows.length;
  return (
    <div
      ref={ref}
      className="min-h-0 flex-1 overflow-y-auto px-3 pb-3"
      onScroll={(e) => {
        check.saveScroll(e.currentTarget.scrollTop);
        if (virtual) setTop(e.currentTarget.scrollTop);
      }}
    >
      <div
        style={
          virtual
            ? {
                paddingTop: start * 56,
                paddingBottom: Math.max(0, rows.length - end) * 56,
              }
            : undefined
        }
      >
        {rows.slice(start, end).map(({ id, item, label }) => {
          if (!item)
            return (
              <h3
                key={id}
                className={cn(
                  "text-muted-foreground flex items-end px-1 pb-1 text-xs font-medium",
                  virtual ? "h-14" : "pt-3"
                )}
              >
                {label}
              </h3>
            );
          const { title, detail } = describe(item);
          const Icon = item.state === "issue" ? TriangleAlert : CircleHelp;
          const restore = item.state === "excluded";
          return (
            <button
              key={id}
              data-check-id={id}
              type="button"
              className={cn(
                focus,
                "flex h-14 w-full items-center gap-2 px-1.5 text-left text-xs disabled:opacity-60"
              )}
              title={[title, detail].join(" · ")}
              disabled={drawing || (restore && item.target?.locked)}
              onClick={() =>
                restore ? toggleException(item) : check.locate(item)
              }
            >
              <Icon
                className={cn(
                  "size-3.5 shrink-0",
                  item.state === "issue"
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{title}</span>
                <span className="text-muted-foreground mt-0.5 block truncate">
                  {detail}
                </span>
              </span>
              {restore ? (
                t("restore")
              ) : (
                <ChevronRight className="text-muted-foreground size-3.5 shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TrackCheckPanel() {
  const clearance = useClearance();
  const clearanceText = useTranslations("editor.clearance");
  const { t, check, pass, measure } = useLabels();
  const drawing = useEditor((s) => s.ui.activeTool === "polyline");
  const { filter, report } = check;
  if (!report) return <p className="p-4 text-xs">{t("pending")}</p>;
  const { items, issues, active } = report;
  const empty = !report.design.shapeOrder.length;
  const rows: Row[] = [];
  const groups = [...categories, "confirm", "excluded"] as const;
  for (const group of groups) {
    const list = items.filter(
      (i) =>
        (filter === "all" || i.category === filter) &&
        (i.state === "issue" ? i.category : i.state) === group
    );
    if (list.length)
      rows.push(
        { id: group, label: t(group) },
        ...list.map((item) => ({ id: item.id, item }))
      );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col text-xs">
      <div className="space-y-2 px-4 pt-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t("title")}</h2>
          <Popover>
            <PopoverTrigger
              aria-label={t("details")}
              className={cn(focus, "p-1.5")}
            >
              <MoreHorizontal className="size-4" />
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="flex w-64 items-center justify-between gap-2 p-3 text-xs"
            >
              {pass("clearance")}
              <Select
                value={String(check.margin)}
                onValueChange={(v) => check.setMargin(Number(v))}
              >
                <SelectTrigger
                  className="h-8 w-24 text-xs"
                  aria-label={pass("clearance")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[0.5, 0.75, 1, 1.25].map((v) => (
                    <SelectItem key={v} value={String(v)}>
                      {measure(v)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </PopoverContent>
          </Popover>
        </div>
        {!empty && (
          <p className="text-muted-foreground">
            <strong
              className={
                issues.length
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }
            >
              {issues.length
                ? t("review", { count: issues.length })
                : t("clear")}
            </strong>{" "}
            · {t("after")}
          </p>
        )}
        {clearance && active.route && !drawing && (
          <button
            type="button"
            className={cn(
              focus,
              "hover:bg-muted flex w-full items-center gap-2 rounded-lg border px-3 py-2"
            )}
            onClick={clearance.start}
          >
            <ScanLine className="size-4" />
            {clearanceText("title")}
            <ChevronRight className="ml-auto size-4" />
          </button>
        )}
        {drawing && <p>{t("drawing")}</p>}
        {(items.length > 0 || filter !== "all") && (
          <div className="flex flex-wrap gap-1">
            {(["all", ...categories] as const).map((key) => (
              <button
                type="button"
                className={cn(focus, "aria-pressed:bg-muted min-h-7 px-2")}
                key={key}
                aria-pressed={key === filter}
                onClick={() => {
                  check.saveScroll(0);
                  check.setFilter(key);
                }}
              >
                {t(key)}{" "}
                <span className="text-muted-foreground">
                  {
                    issues.filter((i) => key === "all" || key === i.category)
                      .length
                  }
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {rows.length ? (
        <CheckRows key={filter} rows={rows} />
      ) : (
        <div className="space-y-3 p-5 text-center">
          <ClipboardCheck className="text-muted-foreground mx-auto mt-10 size-6" />
          <p className="font-semibold">{empty ? t("empty") : t("clear")}</p>
          {empty && <p className="text-muted-foreground">{t("emptyHint")}</p>}
          {categories
            .filter((k) => filter === "all" || filter === k)
            .map((k) => (
              <div key={k} className="flex justify-between">
                <span>{t(k)}</span>
                <span className="text-muted-foreground">
                  {active[k]
                    ? t("ready")
                    : t(
                        (
                          {
                            layout: "noItems",
                            route: "noRoute",
                            inventory: "noStock",
                            timing: "inactive",
                          } as const
                        )[k]
                      )}
                </span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

export function CheckStrip({ mobile = false }: { mobile?: boolean }) {
  const { check, t, describe } = useLabels();
  const drawLabel = useTranslations("inspector.tabs")("draw");
  const { undo, canUndo } = useUndoRedo(false);
  const { report, current, filter } = check;
  const currentDesign = useEditor((s) => s.track.design);
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    back.current?.focus({ preventScroll: true });
  }, [current?.id]);
  if (!current || !report) return null;
  const items = report.items.filter(
    (i) =>
      i.state === current.state && (filter === "all" || i.category === filter)
  );
  const index = items.findIndex((i) => i.id === current.id);
  const resolved = index < 0;
  const item = items[index] ?? current;
  const { issue, passage, target, route } = item;
  const { title, detail } = describe(item);
  const pending =
    report.design !== currentDesign || report.margin !== check.margin;
  const move = (step: number) => {
    if (!items.length) {
      check.show();
      return;
    }
    const next = resolved
      ? (items.find(
          (i) =>
            categories.indexOf(i.category) >=
            categories.indexOf(current.category)
        ) ?? items[0])
      : items[(index + step + items.length) % items.length];
    check.locate(next);
  };
  const editor = useEditor.getState();
  const mobileButton = mobile
    ? "h-9 border-0 bg-transparent px-2 font-semibold text-inherit shadow-none hover:bg-current/5 hover:text-inherit active:bg-current/10"
    : undefined;
  let action: ReactNode;
  if (resolved)
    action = (
      <InspectorActionButton
        className={mobileButton}
        disabled={!canUndo || pending}
        onClick={() => {
          undo();
          check.locate(current);
        }}
      >
        {t("undo")}
      </InspectorActionButton>
    );
  else if (issue?.type === "missing-route" && check.draw)
    action = (
      <InspectorActionButton
        className={mobileButton}
        onClick={() => {
          check.leave();
          check.draw?.();
        }}
      >
        {drawLabel}
      </InspectorActionButton>
    );
  else if (item.state === "confirm")
    action = (
      <InspectorActionButton
        className={mobileButton}
        disabled={target?.locked || pending}
        onClick={() => toggleException(item)}
      >
        {t("excluded")}
      </InspectorActionButton>
    );
  else if (issue?.type === "inventory-shortage") {
    const inventory = normalizeInventoryProfile(currentDesign.inventory);
    action = (
      <InspectorActionButton
        className={mobileButton}
        disabled={pending}
        onClick={() =>
          editor.updateDesignMeta({
            inventory: {
              ...inventory,
              [issue.inventoryKind]:
                inventory[issue.inventoryKind] + issue.missing,
            },
          })
        }
      >
        {t("stock")}
      </InspectorActionButton>
    );
  } else if (
    issue?.type === "timing" &&
    issue.timingIssueType === "missing-start-finish" &&
    target?.kind === "gate"
  ) {
    action = (
      <InspectorActionButton
        className={mobileButton}
        disabled={pending || target.locked}
        onClick={() =>
          editor.updateShape(target.id, {
            meta: getTimingMarkerMeta(target.meta, { role: "start_finish" }),
          })
        }
      >
        {t("role")}
      </InspectorActionButton>
    );
  } else if (passage === "close" && target?.kind === "flag" && route) {
    action = (
      <InspectorActionButton
        className={mobileButton}
        disabled={pending || route.locked}
        onClick={() => {
          const points = clearFlags(route, [target], report.margin);
          const before = checkPassages(
            route,
            route,
            Object.values(currentDesign.shapeById),
            report.margin
          );
          const verified = checkPassages(
            route,
            { ...route, points },
            Object.values(currentDesign.shapeById),
            report.margin
          );
          if (
            verified.issues.has(target.id) ||
            Array.from(verified.issues).some(
              ([id, kind]) => before.issues.get(id) !== kind
            )
          ) {
            toast.info(t("manual"));
            return;
          }
          editor.setPolylinePoints(route.id, points);
        }}
      >
        {t("room")}
      </InspectorActionButton>
    );
  }
  return (
    <div
      className={cn(
        "space-y-1.5 text-xs",
        mobile
          ? "rounded-[inherit] px-3.5 pt-3 pb-1"
          : "mx-3 my-2 rounded-lg p-2.5",
        resolved ? "bg-emerald-500/15" : "bg-amber-400/15"
      )}
    >
      <div className="flex items-center gap-1">
        {resolved ? (
          <Check className="size-4 shrink-0 text-emerald-600" />
        ) : (
          <TriangleAlert className="size-4 shrink-0 text-amber-600" />
        )}
        <strong role="status" title={title} className="min-w-0 flex-1 truncate">
          {resolved ? t("fixed") : title}
        </strong>
        {!resolved && (
          <>
            <span className="text-muted-foreground">
              {t("position", { index: index + 1, total: items.length })}
            </span>
            <button
              className={cn(focus, "p-1")}
              aria-label={t("previous")}
              onClick={() => move(-1)}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              className={cn(focus, "p-1")}
              aria-label={t("next")}
              onClick={() => move(1)}
            >
              <ChevronRight className="size-4" />
            </button>
          </>
        )}
      </div>
      <p className="text-muted-foreground">{resolved ? title : detail}</p>
      <div
        className={cn(
          "flex flex-wrap items-center [&>button]:text-xs",
          mobile
            ? [
                "mt-2 gap-x-1 border-t border-current/20 pt-1 [&>button:not(:last-child):first-child]:-ml-1.5",
                resolved
                  ? "text-emerald-800 dark:text-emerald-300"
                  : "text-amber-800 dark:text-amber-300",
              ]
            : "gap-2 [&>button]:h-7"
        )}
      >
        {action}
        {resolved && items.length > 0 && (
          <InspectorActionButton
            className={mobileButton}
            onClick={() => move(1)}
          >
            {t("next")}
          </InspectorActionButton>
        )}
        <button
          ref={back}
          className={cn(
            focus,
            mobile ? [mobileButton, "-mr-1.5 ml-auto font-medium"] : "px-1"
          )}
          onClick={check.show}
        >
          {t("back")}
        </button>
      </div>
    </div>
  );
}
