import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { ArrowRight, Download, Eye, LoaderCircle, Play } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sanitizeFilenameStem } from "@/lib/export/filename";
import { useFormatter, useLocale, useTranslations } from "use-intl";
import { CatalogTileIcon } from "@/components/editor/catalog-icons";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  getRequiredInventoryCounts,
  inventoryKinds,
} from "@/lib/planning/inventory";
import { getDesignShapes } from "@/lib/track/design";
import {
  getShapeKindLabel,
  getTrackItemAdapter,
  type Translate,
} from "@/lib/track/items/registry";
import { getSmoothRouteLength } from "@/lib/track/overlay-prep";
import { formatCompactFieldSize, formatMeasurement } from "@/lib/track/units";
import { cn } from "@/lib/utils";
import { useEditor } from "@/store/editor";
import { selectPrimaryPolyline } from "@/store/selectors";

interface TrackInfoProps {
  title: string;
  studioHref: string;
  onStartFlyThrough?: () => void;
  showObstacleNumbers?: boolean;
  layout: "panel" | "sheet";
  /** Shown beside the eyebrow, e.g. the panel's collapse button. */
  headerAction?: ReactNode;
}

/**
 * Read-only summary of a shared track: who made it, its size, lap length and
 * the items needed to build it, with the Studio copy as the main action.
 */
export function TrackInfo({
  title,
  studioHref,
  onStartFlyThrough,
  showObstacleNumbers = true,
  layout,
  headerAction,
}: TrackInfoProps) {
  const t = useTranslations("share.viewer.info");
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const format = useFormatter();
  const { unitSystem } = useMeasurementUnitSystem();
  const design = useEditor((state) => state.track.design);
  const route = useEditor(selectPrimaryPolyline);
  const isPanel = layout === "panel";

  const locale = useLocale();
  const [downloading, setDownloading] = useState(false);

  async function downloadLayout() {
    setDownloading(true);
    try {
      const { exportPng } = await import("@/lib/export/exportPng");
      const filename = sanitizeFilenameStem(design.title, "track", "png");
      await exportPng(design, `${filename}.png`, "light", 3, {
        includeObstacleNumbers: showObstacleNumbers,
        locale,
        titleFallback: title,
        unitSystem,
        maxEdgePixels: 4096,
      });
    } catch {
      toast.error(t("downloadFailed"));
    } finally {
      setDownloading(false);
    }
  }

  const { obstacleCount, buildList } = useMemo(() => {
    const shapes = getDesignShapes(design);
    const required = getRequiredInventoryCounts(shapes);
    return {
      obstacleCount: shapes.filter(
        (shape) => getTrackItemAdapter(shape.kind).numberedObstacle === true
      ).length,
      buildList: inventoryKinds
        .filter((kind) => required[kind] > 0)
        .map((kind) => ({ kind, count: required[kind] })),
    };
  }, [design]);

  const lapLength = useMemo(
    () =>
      route && route.points.length >= 2 ? getSmoothRouteLength(route) : null,
    [route]
  );

  const authorName = design.authorName?.trim();
  const updatedAt = design.updatedAt ? new Date(design.updatedAt) : null;
  const updatedLabel =
    updatedAt && !Number.isNaN(updatedAt.getTime())
      ? t("updated", {
          date: format.dateTime(updatedAt, { dateStyle: "medium" }),
        })
      : null;
  const byline = [
    authorName ? t("by", { author: authorName }) : null,
    updatedLabel,
  ]
    .filter(Boolean)
    .join(" · ");
  const description = design.description?.trim();

  const stats = [
    { label: t("obstacles"), value: String(obstacleCount) },
    {
      label: t("field"),
      value: formatCompactFieldSize(
        design.field.width,
        design.field.height,
        unitSystem
      ),
    },
    lapLength !== null
      ? { label: t("lap"), value: formatMeasurement(lapLength, unitSystem) }
      : null,
  ].filter((stat): stat is { label: string; value: string } => Boolean(stat));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={isPanel ? "px-5 pt-3 pb-4" : "px-4 pt-1 pb-4"}>
          <div className="flex min-h-8 items-center justify-between gap-2">
            <p className="text-muted-foreground inline-flex items-center gap-1.5 text-[11px] font-medium">
              <Eye className="size-3" />
              {t("eyebrow")}
            </p>
            {headerAction}
          </div>
          <h1
            className={cn(
              "text-foreground mt-1.5 leading-tight font-semibold break-words",
              isPanel ? "text-xl" : "text-lg"
            )}
          >
            {title}
          </h1>
          {byline ? (
            <p className="text-muted-foreground mt-1 text-xs">{byline}</p>
          ) : null}
          {description ? (
            <p className="text-foreground/85 mt-3 text-[13px] leading-relaxed whitespace-pre-line">
              {description}
            </p>
          ) : null}
        </div>

        <dl
          className={cn(
            "border-border flex flex-wrap gap-x-6 gap-y-3 border-y py-4",
            isPanel ? "px-5" : "px-4"
          )}
        >
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse">
              <dt className="text-muted-foreground mt-0.5 text-[11px]">
                {stat.label}
              </dt>
              <dd className="text-foreground text-base font-semibold whitespace-nowrap tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        {buildList.length > 0 ? (
          <section className={isPanel ? "px-5 pt-4 pb-4" : "px-4 pt-4 pb-4"}>
            <h2 className="text-muted-foreground mb-1.5 text-xs font-medium">
              {t("buildList")}
            </h2>
            {isPanel ? (
              <ul>
                {buildList.map(({ kind, count }) => (
                  <li key={kind} className="flex h-8 items-center gap-2.5">
                    <CatalogTileIcon icon={kind} className="size-5" />
                    <span className="text-foreground flex-1 text-[13px]">
                      {getShapeKindLabel(kind, tShapes)}
                    </span>
                    <span className="text-foreground text-[13px] font-semibold tabular-nums">
                      {count}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="flex flex-wrap gap-x-4 gap-y-2">
                {buildList.map(({ kind, count }) => (
                  <li
                    key={kind}
                    className="text-foreground flex items-center gap-1.5 text-xs font-semibold tabular-nums"
                  >
                    <CatalogTileIcon icon={kind} className="size-[18px]" />
                    <span className="sr-only">
                      {getShapeKindLabel(kind, tShapes)}
                    </span>
                    {count}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>

      <div
        className={cn(
          "flex shrink-0 flex-col gap-2",
          isPanel
            ? "border-border border-t px-5 pt-4 pb-5"
            : "px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        )}
      >
        <Link<RegisteredRouter, string, string>
          href={studioHref}
          preload={false}
          className={cn(
            "bg-brand-primary-solid hover:bg-brand-primary-solid/90 focus-visible:ring-ring inline-flex w-full items-center justify-center gap-1.5 rounded-lg font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:outline-none",
            isPanel ? "h-9 text-[13px]" : "h-11 text-sm"
          )}
        >
          {t("editCopy")}
          <ArrowRight className="size-3.5" />
        </Link>
        <Button
          type="button"
          variant="outline"
          disabled={downloading}
          onClick={downloadLayout}
          className={cn(
            "border-border w-full gap-1.5 rounded-lg bg-transparent shadow-none",
            isPanel ? "h-9 text-[13px]" : "h-11 text-sm"
          )}
        >
          {downloading ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Download />
          )}
          {t("downloadPng")}
        </Button>
        {onStartFlyThrough ? (
          <button
            type="button"
            onClick={onStartFlyThrough}
            className={cn(
              "border-border text-foreground hover:bg-muted focus-visible:ring-ring inline-flex w-full items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
              isPanel ? "h-9 text-[13px]" : "h-11 text-sm"
            )}
          >
            <Play className="size-3.5" />
            {t("flyThrough")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
