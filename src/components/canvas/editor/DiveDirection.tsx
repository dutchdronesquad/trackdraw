import { useMemo } from "react";
import { attachPassage, passageTarget } from "@/lib/track/passages";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import type { PolylineShape } from "@/lib/types";
import { useEditor } from "@/store/editor";

export function DiveDirection({
  path,
  idx,
  inline = false,
}: {
  path: PolylineShape;
  idx: number;
  inline?: boolean;
}) {
  const point = path.points[idx];
  const shapes = useEditor((state) => state.track.design.shapeById);
  const dive = useMemo(() => {
    const target = point.passage
      ? shapes[point.passage.obstacleId]
      : passageTarget(point, Object.values(shapes));
    return target?.kind === "divegate" ? target : null;
  }, [point, shapes]);
  const t = useTranslations("editor.raceLinePoint");
  if (!dive) return null;
  const link = point.passage?.mode === "through" ? point.passage : null;
  function choose(reverse: boolean) {
    if (!dive || reverse === link?.reverse) return;
    const through = link ?? attachPassage(point, dive).passage;
    if (through)
      useEditor.getState().updatePolylinePoint(path.id, idx, {
        passage: { ...through, reverse },
      });
  }
  return (
    <div
      className={
        inline
          ? "bg-muted order-last col-span-full grid grid-cols-2 rounded-lg p-0.5 @min-[43rem]:order-none"
          : "bg-popover flex rounded-lg border p-0.5 shadow-sm"
      }
    >
      {[true, false].map((reverse) => (
        <Button
          key={String(reverse)}
          size="sm"
          className="h-10 gap-1 rounded-md px-2 text-xs aria-pressed:bg-blue-600 aria-pressed:text-white lg:h-8 dark:aria-pressed:bg-sky-300 dark:aria-pressed:text-slate-950"
          variant="ghost"
          aria-pressed={link?.reverse === reverse}
          onClick={() => choose(reverse)}
        >
          {reverse ? <ArrowDown /> : <ArrowUp />}
          {t(reverse ? "diveDown" : "climbUp")}
        </Button>
      ))}
    </div>
  );
}
