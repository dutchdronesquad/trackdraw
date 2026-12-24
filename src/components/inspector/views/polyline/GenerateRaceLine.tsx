import { useState, useRef } from "react";
import { useTranslations } from "use-intl";
import {
  Sparkles,
  GripVertical,
  ArrowRightLeft,
  Map as MapIcon,
} from "lucide-react";
import { Reorder, useDragControls } from "framer-motion";
import { InspectorActionButton } from "@/components/inspector/InspectorActionButton";
import {
  useRouteSuggestion,
  useSuggestionMetrics,
} from "@/components/editor/RouteSuggestion";
import { isNumberedObstacle } from "@/lib/track/obstacleNumbering";
import type { Translate } from "@/lib/track/items/registry";
import type { Shape, PolylineShape } from "@/lib/types";
import { InspectorScrollBody } from "../layout";
import { getShapeDisplayName } from "../list-panel";

export function GenerateRaceLine({
  shapes,
  target,
}: {
  shapes: Shape[];
  target?: PolylineShape;
}) {
  const t = useTranslations("inspector.routeNumbering.generate");
  const controls = useRouteSuggestion();
  if (!shapes.some(isNumberedObstacle)) return null;
  return (
    <InspectorActionButton
      className="w-full"
      disabled={target?.locked}
      onClick={() => controls?.start(target)}
    >
      <Sparkles />
      {t("suggest")}
    </InspectorActionButton>
  );
}

function OrderRow({
  id,
  index,
  name,
  warning,
  finish,
  move,
}: {
  id: string;
  index: number;
  name: string;
  warning?: string;
  finish: () => void;
  move: (direction: number) => void;
}) {
  const t = useTranslations("inspector.routeNumbering.generate");
  const drag = useDragControls();
  const controls = useRouteSuggestion()!;
  const label = index + 1 + " " + name;
  const flip = t("flip", { name: label });
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={drag}
      onDragEnd={finish}
      className="bg-card border-border/40 relative flex items-center gap-2 border-b py-1 text-[13px]"
    >
      <button
        className="text-muted-foreground hover:text-foreground grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-md active:cursor-grabbing"
        aria-label={t("reorder", { name: label })}
        data-vaul-no-drag=""
        onPointerDown={(e) => drag.start(e)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          e.stopPropagation();
          move(e.key === "ArrowUp" ? -1 : 1);
        }}
      >
        <GripVertical className="size-4" />
      </button>
      <span className="bg-foreground text-background grid size-5 shrink-0 place-items-center rounded-full text-xs">
        {index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate" title={name}>
          {name}
        </span>
        {warning && (
          <span className="block text-xs text-amber-700 dark:text-amber-300">
            {warning}
          </span>
        )}
      </span>
      <InspectorActionButton
        size="icon"
        className="aria-pressed:bg-brand-primary/15 aria-pressed:text-brand-primary-text size-9"
        aria-label={flip}
        title={flip}
        aria-pressed={controls.preview?.flipped.has(id)}
        onClick={() => controls.flip(id)}
      >
        <ArrowRightLeft />
      </InspectorActionButton>
    </Reorder.Item>
  );
}

export function SuggestedRoutePanel({ mobile }: { mobile: boolean }) {
  const controls = useRouteSuggestion()!;
  const preview = controls.preview!;
  const { report, design } = preview;
  const t = useTranslations("inspector.routeNumbering.generate");
  const labels = useTranslations("shapes") as unknown as Translate;
  const metrics = useSuggestionMetrics(preview);
  const original = preview.order;
  const byKey = new Map(preview.visits.map((v) => [v.key, v]));
  function visitLabel(key: string) {
    const visit = byKey.get(key)!;
    const link = visit.point.passage;
    const label = name(visit.id);
    if (link?.mode === "opening")
      return t("level", { level: link.level + 1 }) + " · " + label;
    if (link?.mode === "over") return t("over") + " · " + label;
    if (link?.mode === "through" && Math.abs(Math.sin(link.pitch)) > 0.7)
      return (
        t((link.reverse ? -1 : 1) * link.pitch < 0 ? "dive" : "climb") +
        " · " +
        label
      );
    return label;
  }
  // Only reorder the rows during a drag. Regenerate once on drop.
  const [dragging, setDragging] = useState<string[] | null>(null);
  const pending = useRef<string[] | null>(null);
  const close = report.warnings.filter(
    (w) => w.type === "close-obstacles"
  ).length;
  const name = (id: string) =>
    getShapeDisplayName(design.shapeById[id], labels);
  function finish() {
    const ids = pending.current;
    pending.current = null;
    setDragging(null);
    if (ids?.some((id, i) => original[i] !== id)) controls.reorder(ids);
  }
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="border-border/60 space-y-3 border-b p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="text-brand-primary-text size-4" />
          {t("title")}
        </h2>
        {preview.quality.issues.size > 0 && (
          <p
            role="status"
            className="text-xs text-amber-700 dark:text-amber-300"
          >
            {t("reviewCount", { count: preview.quality.issues.size })}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-2 text-xs font-medium tabular-nums">
          <span>
            {metrics.length}
            <span className="text-muted-foreground block font-normal">
              {t("length")}
            </span>
          </span>
          <span>{metrics.count}</span>
          <span>
            {metrics.height}
            <span className="text-muted-foreground block font-normal">
              {t("height")}
            </span>
          </span>
        </div>
      </div>
      <InspectorScrollBody mobileInline={mobile}>
        <div className="p-3 text-xs">
          <h3 className="text-muted-foreground mb-2 font-semibold">
            {t("order")}
          </h3>
          <Reorder.Group
            axis="y"
            values={dragging ?? original}
            onReorder={(ids: string[]) => {
              pending.current = ids;
              setDragging(ids);
            }}
          >
            {(dragging ?? original).map((id, i) => (
              <OrderRow
                key={id}
                id={id}
                index={i}
                name={visitLabel(id)}
                warning={
                  preview.quality.issues.has(id)
                    ? t(`reviewIssue.${preview.quality.issues.get(id)!}`)
                    : undefined
                }
                finish={finish}
                move={(delta) => {
                  const j = i + delta;
                  if (j < 0 || j >= original.length) return;
                  const ids = [...original];
                  [ids[i], ids[j]] = [ids[j], ids[i]];
                  controls.reorder(ids);
                }}
              />
            ))}
          </Reorder.Group>
          {preview.unlinked.length > 0 && (
            <p className="text-muted-foreground mt-3">
              {t("unlinked", { count: preview.unlinked.length })}
            </p>
          )}
          {report.unsupportedShapeIds.length > 0 && (
            <section className="mt-4 space-y-2">
              <h3 className="text-muted-foreground font-semibold">
                {t("skipped")}
              </h3>
              {report.unsupportedShapeIds.map((id) => (
                <div key={id} className="flex items-start gap-2">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-amber-400 font-bold text-black">
                    !
                  </span>
                  <div>
                    {name(id)}
                    <p className="text-muted-foreground">
                      {t(
                        design.shapeById[id].kind === "startfinish"
                          ? "pads"
                          : "unsupported"
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </section>
          )}
          {original.length < 2 && (
            <p className="mt-3">{t("warnings.tooFewObstacles")}</p>
          )}
          {close > 0 && (
            <p className="mt-3">
              {t("warnings.closeObstacles", { count: close })}
            </p>
          )}
        </div>
      </InspectorScrollBody>
      {mobile && (
        <InspectorActionButton
          className="m-3 shrink-0"
          onClick={controls.showMap}
        >
          <MapIcon />
          {t("map")}
        </InspectorActionButton>
      )}
    </div>
  );
}
