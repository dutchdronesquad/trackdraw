import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Copy,
  Group,
  Lock,
  Map as MapIcon,
  Minus,
  Move,
  Plus,
  SlidersHorizontal,
  Spline,
  Trash2,
  Unlock,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  getShapeDisplayLabel,
  type Translate,
} from "@/lib/editor/tool-registry";
import {
  getTrackElementCatalogEntry,
  getTrackElementCatalogIdentity,
} from "@/lib/track/elements/catalog";
import {
  getDiveGateElevationMax,
  getDiveGateElevationMin,
} from "@/lib/track/elements/visual";
import { getDesignShapes } from "@/lib/track/design";
import {
  openingAngleDifference,
  squareToLineRotation,
  standsAcrossLine,
} from "@/lib/track/line-angle";
import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import { normalizeRotationDegrees } from "@/lib/track/orientation";
import { getRaceLineProfile, routeVisits } from "@/lib/track/race-line-profile";
import { feetToMeters, formatMeasurement } from "@/lib/track/units";
import type { Shape, TrackDesign } from "@/lib/types";
import { useEditor } from "@/store/editor";
import { useMobileDock } from "@/store/mobile-dock";
import { selectDesignShapes } from "@/store/selectors";
import {
  DockAction,
  DockBar,
  DockControl,
  DockDetails,
  DockHeader,
  DockIconButton,
  DockPill,
  DockTitle,
} from "./parts";
import type { DockControls } from "./types";
import { ValueRuler } from "./ValueRuler";

type Obstacle = Exclude<Shape, { kind: "polyline" }>;

const signed = (degrees: number) =>
  ((((Math.round(degrees) % 360) + 540) % 360) - 180).toString();

export function useObstacleName() {
  const shapes = useTranslations("shapes") as unknown as Translate;
  const design = useEditor((state) => state.track.design);
  const numbers = useMemo(() => getObstacleNumberMap(design), [design]);
  return (shape: Shape) =>
    [shape.name || getShapeDisplayLabel(shape, shapes), numbers.get(shape.id)]
      .filter(Boolean)
      .join(" ");
}

type Field = "width" | "height" | "raised" | "tilt";
type FieldRow = {
  field: Field;
  key: string;
  value: number;
  min: number;
  max?: number;
  degrees?: boolean;
};

/** The sizes worth changing on the course. The Inspector has all of them. */
function getFields(shape: Obstacle): FieldRow[] {
  const entry = getTrackElementCatalogEntry(
    getTrackElementCatalogIdentity(shape.meta)?.elementId
  );
  if (entry?.kind === shape.kind && entry.editable?.dimensions === false)
    return [];
  switch (shape.kind) {
    case "gate":
      if (shape.frameProfile) return [];
      return [
        { field: "width", key: "width", value: shape.width, min: 0.5 },
        { field: "height", key: "height", value: shape.height, min: 0.5 },
      ];
    case "ladder":
      return [
        { field: "width", key: "width", value: shape.width, min: 0.5 },
        { field: "height", key: "height", value: shape.height, min: 0.5 },
        {
          field: "raised",
          key: "elevation",
          value: shape.elevation ?? 0,
          min: 0,
        },
      ];
    case "divegate":
      return [
        {
          field: "raised",
          key: "elevation",
          value: shape.elevation ?? 3,
          min: getDiveGateElevationMin(shape),
          max: getDiveGateElevationMax(shape) ?? undefined,
        },
        {
          field: "tilt",
          key: "tilt",
          value: shape.tilt ?? 0,
          min: 0,
          max: 90,
          degrees: true,
        },
      ];
    case "barrier":
      return [
        { field: "width", key: "width", value: shape.width, min: 0.3 },
        { field: "height", key: "height", value: shape.height, min: 0.1 },
      ];
    default:
      return [];
  }
}

/** Waypoint that flies through this obstacle, if a line has one. */
function findVisit(design: TrackDesign, id: string) {
  for (const line of getDesignShapes(design)) {
    if (line.kind !== "polyline" || line.points.length < 2) continue;
    const visit = routeVisits(getRaceLineProfile(design, line)).find(
      (v) => v.shape.id === id && v.index >= 0
    );
    if (visit) return { lineId: line.id, index: visit.index };
  }
  return null;
}

export function ObstaclePanel({
  shape,
  controls,
}: {
  shape: Obstacle;
  controls: DockControls;
}) {
  const t = useTranslations("editor.mobileDock");
  const { unitSystem } = useMeasurementUnitSystem();
  const design = useEditor((state) => state.track.design);
  const shapes = useEditor(selectDesignShapes);
  const { panel, expanded, setPanel, setExpanded } = useMobileDock();
  const live = useEditor((state) => state.ui.liveShapePatches[shape.id]);
  const turning = useEditor((state) =>
    state.ui.rotationSession?.shapeId === shape.id
      ? state.ui.rotationSession.previewRotation
      : undefined
  );
  const name = useObstacleName();
  const [step, setStep] = useState(0.1);

  const locked = !!shape.locked;
  const rotation = live?.rotation ?? turning ?? shape.rotation;
  const measure = (metres: number) =>
    formatMeasurement(metres, unitSystem, { precision: 1 });
  const square = useMemo(
    () =>
      standsAcrossLine(shape.kind) ? squareToLineRotation(shape, shapes) : null,
    [shape, shapes]
  );
  const visit = useMemo(() => findVisit(design, shape.id), [design, shape.id]);

  const update = (patch: Partial<Shape>) => {
    const editor = useEditor.getState();
    editor.clearLiveShapePatch(shape.id);
    editor.updateShape(shape.id, patch);
  };
  const turn = (degrees: number) =>
    update({ rotation: normalizeRotationDegrees(degrees) });
  const snapRotation = (degrees: number) => {
    if (square !== null) {
      for (let k = -4; k <= 4; k++) {
        const aligned = square + k * 180;
        if (Math.abs(aligned - degrees) < 3) return aligned;
      }
    }
    const fifteen = Math.round(degrees / 15) * 15;
    return Math.abs(fifteen - degrees) < 1.6 ? fifteen : degrees;
  };

  const size =
    "width" in shape
      ? t("obstacle.size", {
          width: measure(shape.width),
          height: measure(
            ("height" in shape ? shape.height : undefined) ?? shape.width
          ),
        })
      : shape.kind === "flag" && shape.poleHeight
        ? t("obstacle.high", { height: measure(shape.poleHeight) })
        : null;
  const turnable = shape.kind !== "cone" && !locked;
  const nudging = panel === "nudge" && !locked;

  return (
    <>
      <DockHeader expanded={expanded} onExpandedChange={setExpanded}>
        <DockTitle
          title={name(shape)}
          detail={[locked && t("locked"), size].filter(Boolean).join(", ")}
        />
        {turnable && !nudging && (
          <>
            {square !== null &&
              openingAngleDifference(square, rotation) > 1.5 && (
                <DockPill onClick={() => turn(square)}>
                  {t("obstacle.squareToLine")}
                </DockPill>
              )}
            <output className="min-w-12 text-right text-lg font-semibold tabular-nums">
              {signed(rotation)}°
            </output>
          </>
        )}
      </DockHeader>
      {expanded && (
        <DockDetails>
          {!locked &&
            getFields(shape).map((row) => {
              const label = t(`obstacle.${row.field}`);
              const by = row.degrees
                ? 5
                : unitSystem === "imperial"
                  ? feetToMeters(0.5)
                  : 0.1;
              const change = (delta: number) =>
                update({
                  [row.key]: Math.min(
                    row.max ?? 100,
                    Math.max(row.min, Number((row.value + delta).toFixed(3)))
                  ),
                });
              return (
                <div
                  key={row.key}
                  className="border-border dock-side:pl-3 flex h-12 items-center gap-1 border-b pl-4 text-[15px]"
                >
                  <span className="flex-1">{label}</span>
                  <DockIconButton
                    aria-label={t("obstacle.less", { field: label })}
                    disabled={row.value <= row.min}
                    onClick={() => change(-by)}
                  >
                    <Minus aria-hidden className="size-5" />
                  </DockIconButton>
                  <output className="min-w-16 text-center tabular-nums">
                    {row.degrees
                      ? `${Math.round(row.value)}°`
                      : measure(row.value)}
                  </output>
                  <DockIconButton
                    aria-label={t("obstacle.more", { field: label })}
                    disabled={row.value >= (row.max ?? 100)}
                    onClick={() => change(by)}
                  >
                    <Plus aria-hidden className="size-5" />
                  </DockIconButton>
                </div>
              );
            })}
          <div className="dock-side:px-3 grid grid-cols-2 gap-2 px-4 py-3 [&>:last-child:nth-child(odd)]:col-span-2">
            <DockPill onClick={controls.toggleLock}>
              {locked ? <Unlock aria-hidden /> : <Lock aria-hidden />}
              {t(locked ? "unlock" : "lock")}
            </DockPill>
            {controls.tab === "2d" && (
              <DockPill onClick={() => controls.startMultiSelect(shape.id)}>
                <Group aria-hidden />
                {t("obstacle.selectMore")}
              </DockPill>
            )}
            {visit && (
              <DockPill
                onClick={() => {
                  const editor = useEditor.getState();
                  editor.setSelection([visit.lineId]);
                  editor.setVertexSelection({
                    shapeId: visit.lineId,
                    idx: visit.index,
                  });
                }}
              >
                <Spline aria-hidden />
                {t("obstacle.goToLine")}
              </DockPill>
            )}
            <DockPill onClick={controls.openInspector}>
              <SlidersHorizontal aria-hidden />
              {t("allSettings")}
            </DockPill>
          </div>
        </DockDetails>
      )}
      {nudging ? (
        <DockControl>
          <div className="dock-side:h-auto dock-side:flex-wrap dock-side:px-3 flex h-16 items-center gap-1.5 px-4">
            {(
              [
                ["left", -1, 0, ArrowLeft],
                ["up", 0, -1, ArrowUp],
                ["down", 0, 1, ArrowDown],
                ["right", 1, 0, ArrowRight],
              ] as const
            ).map(([direction, dx, dy, Icon]) => (
              <button
                key={direction}
                type="button"
                aria-label={t(`obstacle.${direction}`)}
                onClick={() =>
                  useEditor
                    .getState()
                    .nudgeShapes([shape.id], dx * step, dy * step)
                }
                className="bg-muted active:bg-border focus-visible:ring-ring grid h-12 min-w-11 flex-1 cursor-pointer place-items-center rounded-[11px] outline-none focus-visible:ring-2"
              >
                <Icon aria-hidden className="size-5.5" />
              </button>
            ))}
            <DockPill
              className="h-12 min-w-16 tabular-nums"
              aria-label={t("obstacle.step", { step: measure(step) })}
              onClick={() => setStep(step === 0.1 ? 1 : 0.1)}
            >
              {measure(step)}
            </DockPill>
          </div>
        </DockControl>
      ) : (
        turnable && (
          <DockControl>
            <ValueRuler
              label={t("obstacle.rotation")}
              value={rotation}
              valueText={`${signed(rotation)}°`}
              unit={1}
              spacing={5}
              major={15}
              format={(degrees) => `${signed(degrees)}°`}
              snap={snapRotation}
              onLive={(degrees) =>
                useEditor.getState().setLiveShapePatch(shape.id, {
                  rotation: normalizeRotationDegrees(degrees),
                })
              }
              onCommit={turn}
              onCancel={() =>
                useEditor.getState().clearLiveShapePatch(shape.id)
              }
            />
          </DockControl>
        )
      )}
      <DockBar
        canUndo={controls.canUndo}
        undo={controls.undo}
        done={{ onClick: () => useEditor.getState().setSelection([]) }}
      >
        <DockAction
          icon={Move}
          label={t("obstacle.nudge")}
          aria-pressed={nudging}
          disabled={locked}
          onClick={() => setPanel(nudging ? null : "nudge")}
        />
        <DockAction
          icon={Copy}
          label={t("copy")}
          disabled={locked}
          onClick={controls.duplicate}
        />
        <ViewAction controls={controls} />
        <DockAction
          icon={Trash2}
          label={t("delete")}
          tone="danger"
          disabled={locked}
          onClick={controls.remove}
        />
      </DockBar>
    </>
  );
}

export function ViewAction({ controls }: { controls: DockControls }) {
  const t = useTranslations("editor.mobileDock");
  const flat = controls.tab === "2d";
  return (
    <DockAction
      icon={flat ? Box : MapIcon}
      label={flat ? "3D" : "2D"}
      aria-label={t(flat ? "show3d" : "show2d")}
      onClick={controls.toggleView}
    />
  );
}
