import { memo, useMemo } from "react";
import { useTranslations } from "use-intl";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useRouteSuggestion,
  useSuggestionMetrics,
} from "@/components/editor/RouteSuggestion";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import type { PolylineShape, TrackDesign } from "@/lib/types";

// Try nearby corners in a fixed order. The grid bounds work per badge,
// even when many obstacles overlap at low zoom.
function placeNumbers(design: TrackDesign, ids: string[], zoom: number) {
  const occupied = new Map<string, { x: number; y: number }>();
  const spacing = 21;
  const offsets = [
    [-14, -14],
    [14, -14],
    [-14, 14],
    [14, 14],
    [-32, 0],
    [32, 0],
    [0, -30],
    [0, 30],
    [-26, 24],
    [26, 24],
    [-26, -24],
    [26, -24],
  ];
  return ids.map((id) => {
    const shape = design.shapeById[id];
    for (const [dx, dy] of offsets) {
      const x = shape.x * zoom + dx,
        y = shape.y * zoom + dy;
      const col = Math.floor(x / spacing),
        row = Math.floor(y / spacing);
      let overlap = false;
      for (let i = col - 1; i <= col + 1 && !overlap; i++) {
        for (let j = row - 1; j <= row + 1; j++) {
          const other = occupied.get(i + "," + j);
          if (
            other &&
            Math.abs(x - other.x) < spacing &&
            Math.abs(y - other.y) < spacing
          ) {
            overlap = true;
            break;
          }
        }
      }
      if (overlap) continue;
      occupied.set(col + "," + row, { x, y });
      return { id, x, y };
    }
    return null;
  });
}
export const SuggestedRoute = memo(function SuggestedRoute({
  transform,
}: {
  transform: { x: number; y: number; scale: number };
}) {
  const controls = useRouteSuggestion();
  if (!controls?.preview) return null;
  return <Overlay transform={transform} path={controls.preview.path} />;
});

function Overlay({
  transform,
  path,
}: {
  transform: { x: number; y: number; scale: number };
  path: PolylineShape;
}) {
  const controls = useRouteSuggestion()!;
  const preview = controls.preview!;
  const { design, report } = preview;
  const t = useTranslations("inspector.routeNumbering.generate");
  const { length, count } = useSuggestionMetrics(preview);
  const { x, y, scale } = transform;
  const zoom = design.field.ppm * scale;
  const { arrowMarkers } = getPolyline2DDerived(path);
  const { points } = preview;
  const numbers = useMemo(
    () => placeNumbers(design, report.supportedObstacleIds, zoom),
    [design, report, zoom]
  );
  const skipped = report.unsupportedShapeIds;
  return (
    <>
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full overflow-hidden"
      >
        <g
          transform={`translate(${x} ${y}) scale(${zoom})`}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline
            points={points}
            className="stroke-white/75 dark:stroke-blue-400/20"
            strokeWidth="5"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={points}
            className="stroke-blue-600 dark:stroke-blue-400"
            strokeWidth="2.5"
            strokeDasharray="7 6"
            vectorEffect="non-scaling-stroke"
          />
          {arrowMarkers.map((p, i) => (
            <path
              key={i}
              d="M-4 -4 L1 0 L-4 4"
              transform={`translate(${p.x} ${p.y}) scale(${1 / zoom}) rotate(${(p.angle * 180) / Math.PI})`}
              className="stroke-blue-600 dark:stroke-blue-400"
              strokeWidth="2.5"
            />
          ))}
        </g>
        {numbers.map((badge, i) => {
          if (!badge) return null;
          return (
            <g
              key={preview.order[i]}
              transform={`translate(${x + badge.x} ${y + badge.y})`}
            >
              <circle
                r="10"
                fill={
                  preview.quality.issues.has(preview.order[i])
                    ? "#b45309"
                    : "#101828"
                }
                stroke="white"
              />
              <text
                textAnchor="middle"
                y="3.5"
                fill="white"
                fontSize="10"
                fontWeight="600"
              >
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      {skipped.map((id) => {
        const shape = design.shapeById[id];
        const reason = t(shape.kind === "startfinish" ? "pads" : "unsupported");
        return (
          <button
            key={id}
            type="button"
            className="group absolute z-10 grid size-6 -translate-x-full -translate-y-full place-items-center rounded-full bg-amber-400 text-xs font-bold text-black shadow-sm ring-1 ring-white"
            style={{ left: x + shape.x * zoom, top: y + shape.y * zoom }}
            aria-label={reason}
            onClick={(event) => event.currentTarget.focus()}
          >
            !
            <span className="pointer-events-none absolute bottom-full mb-1 hidden w-36 rounded-md bg-slate-950 p-2 text-xs font-normal text-white group-hover:block group-focus:block">
              {reason}
            </span>
          </button>
        );
      })}
      <div className="absolute inset-x-2 bottom-[calc(5.15rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-1 rounded-2xl bg-slate-950/95 p-2 text-xs text-white shadow-xl lg:bottom-5">
        <button
          type="button"
          className="flex min-w-0 items-center gap-2 px-2 text-left"
          aria-label={t("review")}
          onClick={controls.review}
        >
          <Sparkles className="size-4 shrink-0 text-blue-300" />
          <span className="min-w-0">
            <strong className="block truncate">
              {preview.quality.issues.size ? (
                <span className="text-amber-300">
                  {t("reviewCount", { count: preview.quality.issues.size })}
                </span>
              ) : (
                t("title")
              )}
            </strong>
            <span className="block truncate text-slate-300">
              {count} · {length}
            </span>
          </span>
        </button>
        <Button
          variant="ghost"
          size="sm"
          className="text-white hover:bg-white/10 hover:text-white"
          onClick={controls.discard}
        >
          {t("discard")}
        </Button>
        <Button
          size="sm"
          className="bg-white text-slate-950 hover:bg-slate-100"
          onClick={controls.accept}
        >
          <Check className="hidden lg:block" />
          <span className="lg:hidden">{t("shortUse")}</span>
          <span className="hidden lg:inline">{t("use")}</span>
        </Button>
      </div>
    </>
  );
}
