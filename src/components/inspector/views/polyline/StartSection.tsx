import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { Flag, Play, Plus, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MeasurementNum } from "@/components/inspector/shared";
import { useEditor } from "@/store/editor";
import {
  setLeadInOffset,
  getLeadIn,
  startGateOffer,
  withLeadIn,
} from "@/lib/track/lead-in";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { RaceLineProfile } from "@/lib/track/race-line-profile";
import type { PolylineShape, TrackDesign } from "@/lib/types";

function SetStart({
  line,
  offer,
  fromGate = false,
}: {
  line: PolylineShape;
  fromGate?: boolean;
  offer: NonNullable<ReturnType<typeof startGateOffer>>;
}) {
  const t = useTranslations("inspector.polyline");
  const patch = useMemo(() => withLeadIn(line, offer), [line, offer]);
  if (!patch) return null;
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
          editor.updateShape(line.id, patch);
          editor.setSelection([line.id]);
        }}
      >
        <Flag />
        {t(fromGate ? "setStartFinish" : "addStartLine")}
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
  if (offer)
    return (
      <SetStart
        line={line}
        offer={offer}
        fromGate={offer.gate.shape.id === id}
      />
    );
  return (
    <Button
      size="sm"
      variant="outline"
      className="w-full"
      onClick={() => useEditor.getState().setSelection([line.id])}
    >
      <Pencil />
      {t(line.locked ? "viewStartLine" : "editStartLine")}
    </Button>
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
  const unit = unitSystem === "imperial" ? "ft" : "m";
  const gateName = useTranslations("shapes")("kindLabels.gate");
  const offer = useMemo(
    () => startGateOffer(design, line, profile),
    [design, line, profile]
  );
  const branch = useMemo(() => getLeadIn(line), [line]);
  const gate =
    offer?.gate.shape ??
    (line.startFinishId ? design.shapeById[line.startFinishId] : null);
  if (!gate || (!branch && !offer)) return null;
  const update = (points?: PolylineShape["points"]) =>
    useEditor
      .getState()
      .updateShape(
        line.id,
        points
          ? { leadIn: { ...line.leadIn, points } }
          : { startFinishId: undefined, leadIn: undefined }
      );
  return (
    <section className="space-y-2 border-t pt-3 text-xs">
      <div className="flex items-center justify-between">
        <h4 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          {t("start")}
        </h4>
        {branch && !line.locked && (
          <Button
            variant="ghost"
            className="text-muted-foreground h-7 px-2 text-xs"
            size="sm"
            aria-label={t("removeLeadIn")}
            title={t("removeLeadIn")}
            onClick={() => update()}
          >
            {t("removeLeadIn")}
          </Button>
        )}
      </div>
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
        {branch && (
          <span className="ml-auto shrink-0 font-mono">
            {formatMeasurement(branch.distanceToGate, unitSystem, {
              precision: 1,
            })}
          </span>
        )}
      </div>
      {offer && <SetStart line={line} offer={offer} />}
      {branch && !line.locked && (
        <>
          <p className="text-muted-foreground leading-relaxed">
            {t("editStartHelp")}
          </p>
          <div className="flex items-center gap-1">
            <div className="mr-auto">
              {t("joinBeforeGate")}
              <div className="text-muted-foreground text-[11px]">
                {t("atGateHint", { unit })}
              </div>
            </div>
            <div className="w-16">
              <MeasurementNum
                unitSystem={unitSystem}
                ariaLabel={t("joinBeforeGate")}
                valueMeters={Math.min(
                  branch.maxOffset,
                  line.leadIn?.joinBeforeGate ?? 0
                )}
                minMeters={0}
                maxMeters={branch.maxOffset}
                onChange={(offset) =>
                  useEditor.getState().updateShape(line.id, {
                    leadIn: setLeadInOffset(line, offset),
                  })
                }
              />
            </div>
            <span
              className={
                branch.points.length > 3
                  ? "text-muted-foreground w-[68px]"
                  : "text-muted-foreground w-8"
              }
            >
              {unit}
            </span>
          </div>
          {branch.points.slice(1, -1).map((point, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="mr-auto">
                {t("approachHeight", { index: i + 1 })} ({unit})
              </span>
              <div className="w-16">
                <MeasurementNum
                  unitSystem={unitSystem}
                  ariaLabel={t("approachHeight", { index: i + 1 })}
                  valueMeters={point.z ?? 0}
                  minMeters={0}
                  maxMeters={100}
                  onChange={(z) =>
                    update(
                      branch.points.map((p, j) =>
                        j === i + 1 ? { ...p, z } : p
                      )
                    )
                  }
                />
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={t("addApproachPoint")}
                title={t("addApproachPoint")}
                onClick={() => {
                  const points = branch.points.slice();
                  points.splice(i + 2, 0, branch.midpoints[i + 1]);
                  update(points);
                }}
              >
                <Plus />
              </Button>
              {branch.points.length > 3 && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  aria-label={t("removeApproachPoint", { index: i + 1 })}
                  onClick={() =>
                    update(branch.points.filter((_, j) => j !== i + 1))
                  }
                >
                  <Trash2 />
                </Button>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
