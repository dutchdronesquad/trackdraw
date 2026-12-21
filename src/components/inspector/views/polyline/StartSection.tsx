import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { Flag, Play, Pencil, Trash2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTimingMarkerMeta, getShapeTimingMarker } from "@/lib/track/timing";
import { useEditor } from "@/store/editor";
import { getLeadIn, startGateOffer, withLeadIn } from "@/lib/track/lead-in";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { RaceLineProfile } from "@/lib/track/race-line-profile";
import type { PolylineShape, TrackDesign } from "@/lib/types";

function RemoveStartLine({ line }: { line: PolylineShape }) {
  const t = useTranslations("inspector.polyline");
  if (line.locked) return null;
  return (
    <Button
      size="icon"
      variant="ghost"
      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive size-9 shrink-0"
      title={t("removeStartLine")}
      aria-label={t("removeStartLine")}
      onClick={() =>
        useEditor
          .getState()
          .updateShape(line.id, { leadIn: null, startFinishId: undefined })
      }
    >
      <Trash2 />
    </Button>
  );
}

function SetStart({
  line,
  offer,
}: {
  line: PolylineShape;
  offer: NonNullable<ReturnType<typeof startGateOffer>>;
}) {
  const t = useTranslations("inspector.polyline");
  const patch = useMemo(() => withLeadIn(line, offer), [line, offer]);
  if (!patch) return null;
  if (line.leadIn === null && !offer.throughPads) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground w-full justify-start"
        onClick={() => useEditor.getState().updateShape(line.id, patch)}
      >
        <RotateCcw />
        {t("restoreStartLine")}
      </Button>
    );
  }
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted-foreground leading-relaxed">
        {t(offer.throughPads ? "convertStartHelp" : "addStartHelp", {
          number: offer.gate.number,
        })}
      </p>
      <Button
        className="w-full"
        size="sm"
        onClick={() => {
          const editor = useEditor.getState();
          if (offer.throughPads) editor.updateShape(line.id, patch);
          else
            editor.updateShape(offer.gate.shape.id, {
              meta: getTimingMarkerMeta(offer.gate.shape.meta, {
                role: "start_finish",
              }),
            });

          editor.setSelection([line.id]);
        }}
      >
        <Flag />
        {t("setStartFinish")}
      </Button>
    </div>
  );
}

function findStartLine(design: TrackDesign, id: string) {
  const lines = design.shapeOrder
    .map((key) => design.shapeById[key])
    .filter((line): line is PolylineShape => line.kind === "polyline");
  const existing = lines.find(
    (line) => line.leadIn?.padsId === id || line.startFinishId === id
  );
  if (existing) return { line: existing, offer: null };
  for (const line of lines) {
    const offer = startGateOffer(design, line);
    if (offer && (offer.gate.shape.id === id || offer.pad.id === id))
      return { line, offer };
  }
  return null;
}
export function StartLineAction({ id }: { id: string }) {
  const t = useTranslations("inspector.polyline");
  const design = useEditor((s) => s.track.design);
  const target = useMemo(() => findStartLine(design, id), [design, id]);
  if (!target)
    return design.shapeById[id]?.kind === "startfinish" ? (
      <p className="text-muted-foreground text-xs leading-relaxed">
        {t("startRequiresLap")}
      </p>
    ) : null;
  const { line, offer } = target;
  if (offer) {
    if (line.leadIn === null) return <SetStart line={line} offer={offer} />;
    if (
      offer.gate.shape.locked ||
      (!offer.throughPads &&
        (getShapeTimingMarker(offer.gate.shape) ||
          design.shapeOrder.some(
            (key) =>
              getShapeTimingMarker(design.shapeById[key])?.role ===
              "start_finish"
          )))
    )
      return null;
    return <SetStart line={line} offer={offer} />;
  }
  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="outline"
        className="min-w-0 flex-1"
        onClick={() => useEditor.getState().setSelection([line.id])}
      >
        <Pencil />
        {t(line.locked ? "viewStartLine" : "editStartLine")}
      </Button>
      <RemoveStartLine line={line} />
    </div>
  );
}

export function StartSection({
  design,
  line,
  profile,
  unitSystem,
}: {
  design: TrackDesign;
  line: PolylineShape;
  profile: RaceLineProfile;
  unitSystem: MeasurementUnitSystem;
}) {
  const t = useTranslations("inspector.polyline");
  const gateName = useTranslations("shapes")("kindLabels.gate");
  const offer = useMemo(
    () => startGateOffer(design, line, profile),
    [design, line, profile]
  );
  const branch = useMemo(() => getLeadIn(line), [line]);
  if (offer && (offer.throughPads || line.leadIn === null))
    return <SetStart line={line} offer={offer} />;
  const gate = line.startFinishId ? design.shapeById[line.startFinishId] : null;
  if (!gate || !branch) return null;
  return (
    <section className="border-t pt-3 text-xs" aria-label={t("start")}>
      <div className="flex items-center gap-1.5">
        <Play className="size-3 shrink-0" />
        {t("startPads")}
        <span
          aria-hidden
          className="w-7 shrink-0 border-t-2 border-dotted border-slate-500"
        />
        <Flag className="size-3 shrink-0" />
        <span className="truncate">
          {gate.name?.trim() || gateName}{" "}
          {profile.passages.find((p) => p.shape.id === gate.id)?.number ?? 1}
        </span>
        <span className="ml-auto shrink-0 font-mono">
          {formatMeasurement(branch.length, unitSystem, { precision: 1 })}
        </span>
        <RemoveStartLine line={line} />
      </div>
    </section>
  );
}
