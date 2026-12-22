import { useTranslations } from "use-intl";
import { ArrowRightLeft, Unlink } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InspectorActionButton } from "@/components/inspector/InspectorActionButton";
import { useEditor } from "@/store/editor";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import {
  attachPassage,
  openings,
  passageTarget,
  passageVisits,
} from "@/lib/track/passages";
import { passageLabel } from "@/lib/track/passage-labels";
import type { PolylineShape, RoutePassage } from "@/lib/types";

export function PassageControl({
  line,
  index,
}: {
  line: PolylineShape;
  index: number;
}) {
  const t = useTranslations("inspector.polyline");
  const labels = useTranslations("shapes") as unknown as Translate;
  const design = useEditor((s) => s.track.design);
  const update = useEditor((s) => s.updatePolylinePoint);
  const point = line.points[index];
  const link = point.passage;
  function set(passage?: RoutePassage) {
    update(line.id, index, { passage });
  }
  if (!link) {
    const nearby = design.shapeOrder.flatMap(
      (id) => passageTarget(point, [design.shapeById[id]]) ?? []
    );
    if (!nearby.length) return null;
    return (
      <div className="mt-2 flex flex-wrap gap-1">
        {nearby.map((shape, i) => (
          <InspectorActionButton
            key={shape.id}
            onClick={() => {
              const before =
                line.points[index - 1] ??
                (line.closed ? line.points.at(-1) : undefined);
              const after =
                line.points[index + 1] ??
                (line.closed ? line.points[0] : undefined);
              set(attachPassage(point, shape, before, after).passage);
            }}
          >
            {t("linkPass", {
              name: shape.name || getShapeKindLabel(shape.kind, labels),
            })}
            {nearby.length > 1 && " " + (i + 1)}
          </InspectorActionButton>
        ))}
      </div>
    );
  }
  const shape = design.shapeById[link.obstacleId];
  const sequence = passageVisits(line).findIndex((v) => v.slot === index) + 1;
  const flip =
    link.mode === "left" || link.mode === "right"
      ? t("changeSide")
      : t("reversePass");
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
      <span className="mr-auto font-medium tabular-nums">
        {t("passNumber", { label: passageLabel(link, sequence) })}
      </span>
      {link.mode === "opening" &&
        (shape.kind === "ladder" || shape.kind === "tower") && (
          <Select
            value={String(link.level)}
            onValueChange={(value) => set({ ...link, level: Number(value) })}
          >
            <SelectTrigger
              aria-label={t("opening")}
              className="h-8 w-auto gap-1 px-2 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {openings(shape).map((_, i) => (
                <SelectItem key={i} value={String(i)}>
                  {t("passLevel", { level: i + 1 })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      <InspectorActionButton
        size="icon"
        title={flip}
        aria-label={flip}
        onClick={() =>
          set(
            link.mode === "left" || link.mode === "right"
              ? { ...link, mode: link.mode === "left" ? "right" : "left" }
              : { ...link, reverse: !link.reverse }
          )
        }
      >
        <ArrowRightLeft />
      </InspectorActionButton>
      <InspectorActionButton
        size="icon"
        title={t("unlinkPass")}
        aria-label={t("unlinkPass")}
        onClick={() => set()}
      >
        <Unlink />
      </InspectorActionButton>
    </div>
  );
}
