import { ArrowLeftRight, Link2, Minus, Plus, Unlink } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import {
  attachPassage,
  isPassageTarget,
  openings,
  passageNumbers,
  passageTarget,
  resolvePassage,
} from "@/lib/track/passages";
import { formatMeasurement } from "@/lib/track/units";
import type { PolylineShape, RoutePassage } from "@/lib/types";
import { useEditor } from "@/store/editor";

type Props = { path: PolylineShape; idx: number };
export function AttachPassage({ path, idx }: Props) {
  const t = useTranslations("editor.passage");
  const labels = useTranslations("shapes") as unknown as Translate;
  const shapes = useEditor((s) => s.track.design.shapeById);
  const points = path.points,
    p = points[idx];
  const o = passageTarget(p, Object.values(shapes));
  if (!o) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      className="text-xs"
      onClick={() => {
        const a = points[idx - 1] ?? (path.closed ? points.at(-1) : undefined);
        const b = points[idx + 1] ?? (path.closed ? points[0] : undefined);
        const next = points.slice();
        next[idx] = attachPassage(p, o, a, b);
        useEditor.getState().setPolylinePoints(path.id, next);
      }}
    >
      <Link2 />
      {t("attach", { name: o.name || getShapeKindLabel(o.kind, labels) })}
    </Button>
  );
}

export function PassageControls({ path, idx }: Props) {
  const t = useTranslations("editor.passage");
  const labels = useTranslations("shapes") as unknown as Translate;
  const { unitSystem } = useMeasurementUnitSystem();
  const point = path.points[idx],
    link = point.passage;
  const o = useEditor((s) =>
    link ? s.track.design.shapeById[link.obstacleId] : undefined
  );
  if (!link || !isPassageTarget(o)) return null;
  const measure = (v: number) =>
    formatMeasurement(v, unitSystem, { precision: 2 });
  function apply(passage?: RoutePassage) {
    useEditor.getState().updatePolylinePoint(path.id, idx, { passage });
  }
  function adjust(
    label: string,
    value: number,
    set: (n: number) => RoutePassage
  ) {
    const button = (d: number) => {
      const next = resolvePassage(
        { ...point, passage: set(+(value + d).toFixed(2)) },
        o
      );
      return (
        <Button
          size="icon"
          variant="ghost"
          className="size-9"
          aria-label={t(d < 0 ? "decrease" : "increase", { label })}
          disabled={
            next.x === point.x && next.y === point.y && next.z === point.z
          }
          onClick={() => apply(next.passage)}
        >
          {d < 0 ? <Minus /> : <Plus />}
        </Button>
      );
    };
    return (
      <div className="flex items-center rounded-lg border tabular-nums">
        {button(-0.1)}
        {label} {measure(value)}
        {button(0.1)}
      </div>
    );
  }
  function option(active: boolean, label: string, next: RoutePassage) {
    return (
      <Button
        key={label}
        size="sm"
        className="h-9 text-xs"
        variant={active ? "default" : "ghost"}
        aria-pressed={active}
        onClick={() => apply(next)}
      >
        {label}
      </Button>
    );
  }
  const numbers = passageNumbers(path.points);
  const peers = path.points.flatMap((p, i) =>
    p.passage?.obstacleId === o.id ? [i] : []
  );
  const name = o.name || getShapeKindLabel(o.kind, labels);
  return (
    <div className="flex max-w-full flex-col items-center gap-1 p-1 text-xs">
      <div className="flex w-full flex-wrap items-center justify-center gap-1">
        <span className="max-w-40 truncate px-1 font-semibold">
          {name} · {measure(point.z ?? 0)}
        </span>
        {peers.length > 1 &&
          peers.map((i) => (
            <Button
              size="sm"
              key={i}
              variant={i === idx ? "secondary" : "ghost"}
              aria-pressed={i === idx}
              onClick={() =>
                useEditor
                  .getState()
                  .setVertexSelection({ shapeId: path.id, idx: i })
              }
            >
              #{numbers[i]}
            </Button>
          ))}
        <Button size="sm" variant="ghost" onClick={() => apply()}>
          <Unlink />
          {t("detach")}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1">
        {link.mode === "opening" &&
          (o.kind === "ladder" || o.kind === "tower") && (
            <>
              {openings(o).map((_, level, slots) =>
                option(
                  level === link.level,
                  level === 0
                    ? t("bottom")
                    : level === slots.length - 1
                      ? t("top")
                      : t("level", { number: level + 1 }),
                  { ...link, level }
                )
              )}
              {adjust(t("aboveSill"), link.aboveSill, (aboveSill) => ({
                ...link,
                aboveSill,
              }))}
            </>
          )}
        {(link.mode === "through" || link.mode === "over") && (
          <>
            {option(link.mode === "through", t("through"), {
              ...link,
              mode: "through",
            })}
            {option(link.mode === "over", t("over"), { ...link, mode: "over" })}
            {link.mode === "over" &&
              adjust(t("clearance"), link.clearance, (clearance) => ({
                ...link,
                clearance,
              }))}
          </>
        )}
        {link.mode === "left" || link.mode === "right" ? (
          <>
            {option(link.mode === "left", t("left"), { ...link, mode: "left" })}
            {option(link.mode === "right", t("right"), {
              ...link,
              mode: "right",
            })}
            {adjust(t("radius"), link.radius, (radius) => ({
              ...link,
              radius,
            }))}
            <div className="flex items-center rounded-lg border tabular-nums">
              {([-1, 1] as const).map((d) => (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9"
                  key={d}
                  disabled={d < 0 && !point.z}
                  onClick={() =>
                    useEditor.getState().updatePolylinePoint(path.id, idx, {
                      z: Math.max(0, +((point.z ?? 0) + d * 0.1).toFixed(2)),
                    })
                  }
                  aria-label={t(d < 0 ? "decrease" : "increase", {
                    label: t("height"),
                  })}
                >
                  {d < 0 ? <Minus /> : <Plus />}
                </Button>
              ))}
              {t("height")}
            </div>
          </>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={link.reverse}
            onClick={() => apply({ ...link, reverse: !link.reverse })}
          >
            <ArrowLeftRight />
            {t("reverse")}
          </Button>
        )}
      </div>
    </div>
  );
}
