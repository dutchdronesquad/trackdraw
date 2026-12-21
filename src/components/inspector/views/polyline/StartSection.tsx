import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { Flag, Play, Plus, Trash2, X } from "lucide-react";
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
}: {
  line: PolylineShape;
  offer: NonNullable<ReturnType<typeof startGateOffer>>;
}) {
  const t = useTranslations("inspector.polyline");
  const patch = useMemo(() => withLeadIn(line, offer), [line, offer]);
  if (!patch) return null;
  return (
    <Button
      className="w-full"
      variant="outline"
      size="sm"
      onClick={() => {
        const editor = useEditor.getState();
        editor.updateShape(line.id, patch);
        editor.setSelection([line.id]);
      }}
    >
      <Flag />
      {t("setStartFinish")}
    </Button>
  );
}

function findStartLine(design: TrackDesign, id: string) {
  for (const key of design.shapeOrder) {
    const line = design.shapeById[key];
    if (line.kind !== "polyline") continue;
    const offer = startGateOffer(design, line);
    if (offer?.gate.shape.id === id) return { line, offer };
  }
  return null;
}
export function GateStartAction({ id }: { id: string }) {
  const design = useEditor((s) => s.track.design);
  const target = useMemo(() => findStartLine(design, id), [design, id]);
  return target ? <SetStart {...target} /> : null;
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
            className="size-8"
            size="icon"
            aria-label={t("removeLeadIn")}
            title={t("removeLeadIn")}
            onClick={() => update()}
          >
            <X />
          </Button>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <Play className="size-3 shrink-0" />
        {t("startPads")} →{" "}
        <span className="truncate">
          {profile.passages.find((p) => p.shape.id === gate.id)?.number ?? 1}{" "}
          {gate.name?.trim() || gateName}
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
          <div className="flex items-center justify-between gap-1">
            <span>{t("joinBeforeGate")}</span>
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
          </div>
          {branch.points.slice(1, -1).map((point, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="mr-auto">
                {t("approachHeight", { index: i + 1 })}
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
              <Button
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={t("removeApproachPoint", { index: i + 1 })}
                disabled={branch.points.length <= 3}
                onClick={() =>
                  update(branch.points.filter((_, j) => j !== i + 1))
                }
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
