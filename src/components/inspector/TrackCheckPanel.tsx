import { useState } from "react";
import { useTranslations } from "use-intl";
import { ShieldCheck, LocateFixed, X, Check } from "lucide-react";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { PassageDetails } from "@/components/canvas/editor/PassageFeedback";
import { useEditor } from "@/store/editor";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import type { TrackPreflightIssue } from "@/lib/track/preflight";
import { InspectorActionButton } from "./InspectorActionButton";
import { getIssueLabel } from "./PreflightSummary";

const categories = ["race", "layout", "timing", "inventory"] as const;
type Category = (typeof categories)[number];
function category(issue: TrackPreflightIssue): Category {
  if (issue.type === "off-route") return "layout";
  return issue.category === "route" ? "race" : issue.category;
}
export function TrackCheckPanel({ onVisit }: { onVisit: () => void }) {
  const check = useTrackCheck();
  const t = useTranslations("inspector");
  const labels = useTranslations("shapes") as unknown as Translate;
  const [filter, setFilter] = useState<Category | "all">("all");
  const shapes = useEditor((s) => s.track.design.shapeById);
  if (!check) return null;
  const { report, passages, path, margin, setMargin, focus, show } = check;
  const byId = new Map(Object.entries(shapes));
  const numbers = new Map<string, number>();
  const indices = new Map<string, number>();
  for (const shape of byId.values()) {
    const index = (indices.get(shape.kind) ?? 0) + 1;
    indices.set(shape.kind, index);
    numbers.set(shape.id, index);
  }
  const titles = {
    all: t("trackCheck.all"),
    race: t("polyline.sectionTitle"),
    layout: t("tabs.layout"),
    timing: t("preflight.categories.timing"),
    inventory: t("preflight.categories.inventory"),
  };
  const issues = (key: Category) =>
    report.issues.filter((i) => category(i) === key);
  const count = (key: Category | "all") =>
    key === "all"
      ? check.count
      : issues(key).length +
        (key === "race" ? (passages?.issues.size ?? 0) : 0);
  function visit(
    ids: string[],
    point?: { x: number; y: number },
    idx?: number
  ) {
    const editor = useEditor.getState();
    const targets = ids.filter((id) => shapes[id]);
    if (!targets.length) return;
    if (editor.ui.activeTool !== "polyline") editor.setActiveTool("select");
    editor.setSelection(targets);
    if (idx != null && point)
      editor.setVertexSelection({ shapeId: targets[0], idx });
    if (point) focus(point.x, point.y);
    onVisit();
    show(false);
  }
  return (
    <div className="flex h-full flex-col text-xs">
      <div className="flex items-center gap-2 px-3 py-2">
        <ShieldCheck className="size-4" />
        <h2 className="flex-1 text-sm font-semibold">
          {t("trackCheck.title")}
        </h2>
        <InspectorActionButton
          size="icon"
          aria-label={t("trackCheck.close")}
          onClick={() => show(false)}
        >
          <X />
        </InspectorActionButton>
      </div>
      <div className="border-border flex flex-wrap gap-1 border-b px-3 pb-2">
        {(["all", ...categories] as const).map((key) => (
          <InspectorActionButton
            key={key}
            aria-pressed={filter === key}
            className="aria-pressed:bg-brand-primary/10 aria-pressed:text-brand-primary h-7 gap-1 px-2 text-xs"
            onClick={() => setFilter(key)}
          >
            {titles[key]}{" "}
            <span className="text-muted-foreground tabular-nums">
              {count(key)}
            </span>
          </InspectorActionButton>
        ))}
      </div>
      {check.ignored.length > 0 && (
        <InspectorActionButton
          className="mx-3 my-1"
          onClick={() => check.setIgnored([])}
        >
          {t("trackCheck.restore", { count: check.ignored.length })}
        </InspectorActionButton>
      )}
      <div className="divide-border min-h-0 flex-1 divide-y overflow-y-auto px-3">
        {categories
          .filter((key) => filter === "all" || key === filter)
          .map((key) => {
            const active =
              key === "race"
                ? !!path
                : report.checks.find(
                    (c) => c.category === (key === "layout" ? "route" : key)
                  )?.active;
            return (
              <section key={key} className="space-y-2 py-4">
                <h3 className="flex items-center justify-between font-semibold">
                  {titles[key]}
                  <span className="text-muted-foreground font-normal">
                    {count(key) ||
                      (!active ? (
                        t("preflight.checkInactive")
                      ) : (
                        <Check
                          className="size-4 text-emerald-600"
                          aria-label={t("trackCheck.clear")}
                        />
                      ))}
                  </span>
                </h3>
                {issues(key).map((issue) => {
                  const ids = issue.shapeIds?.length
                    ? issue.shapeIds
                    : issue.routeId
                      ? [issue.routeId]
                      : [];
                  const item = shapes[ids[0]];
                  const point =
                    issue.type === "route-warning" && item?.kind === "polyline"
                      ? item.points[issue.waypointIndex ?? 0]
                      : item;
                  const idx =
                    issue.type === "route-warning"
                      ? issue.waypointIndex
                      : undefined;
                  return (
                    <div className="flex items-center gap-1" key={issue.id}>
                      <button
                        type="button"
                        disabled={!item}
                        className="hover:bg-muted flex min-h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2 py-1 text-left leading-relaxed"
                        onClick={() => visit(ids, point, idx)}
                      >
                        <span>
                          {issue.type === "off-route" &&
                          item &&
                          !item.name?.trim() ? (
                            t("trackCheck.offRoute", {
                              name: getShapeKindLabel(item.kind, labels),
                              number: numbers.get(item.id) ?? 1,
                            })
                          ) : (
                            <>
                              {idx != null && (
                                <strong className="block">
                                  {t("elevationChart.waypointSingle", {
                                    index: idx + 1,
                                  })}
                                </strong>
                              )}
                              {getIssueLabel(issue, byId, t, labels)}
                            </>
                          )}
                        </span>
                        {item && (
                          <LocateFixed className="text-muted-foreground size-4 shrink-0" />
                        )}
                      </button>
                      {issue.type === "off-route" && (
                        <InspectorActionButton
                          size="icon"
                          aria-label={t("trackCheck.intentional")}
                          title={t("trackCheck.intentional")}
                          onClick={() =>
                            check.setIgnored([...check.ignored, issue.id])
                          }
                        >
                          <Check />
                        </InspectorActionButton>
                      )}
                    </div>
                  );
                })}
                {key === "race" &&
                  path &&
                  passages &&
                  passages.rows.length > 0 && (
                    <PassageDetails
                      compact={!passages.issues.size && filter === "all"}
                      result={passages}
                      path={path}
                      margin={margin}
                      setMargin={setMargin}
                      disabled={!!path.locked || shapes[path.id] !== path}
                      focus={(x, y) => visit([path.id], { x, y })}
                    />
                  )}
              </section>
            );
          })}
      </div>
    </div>
  );
}
