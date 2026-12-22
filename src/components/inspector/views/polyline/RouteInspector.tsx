import { PassageControl } from "./PassageControl";
import { HallReadout } from "@/components/inspector/HallReadout";
import { StartSection } from "./StartSection";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { deriveTurns, isTurn } from "@/lib/track/turns";
import { useMemo, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useEditor } from "@/store/editor";
import { InspectorActionButton } from "@/components/inspector/InspectorActionButton";
import { MeasurementNum } from "@/components/inspector/shared";
import {
  getInsertedWaypointMidpoint,
  getNextAppendedWaypoint,
} from "@/lib/inspector/single/view-model";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { PolylineShape } from "@/lib/types";
import type { SingleInspectorViewProps } from "../single-shape";
import { ProfileChart } from "./ProfileChart";

type Props = Pick<
  SingleInspectorViewProps,
  | "updatePolylinePoint"
  | "insertPolylinePoint"
  | "appendPolylinePoint"
  | "removePolylinePoint"
  | "setHoveredWaypoint"
> & {
  mobileInline?: boolean;
  shape: PolylineShape;
  unitSystem: MeasurementUnitSystem;
  children: ReactNode;
  connectAction?: ReactNode;
};
export function RouteInspector({
  mobileInline,
  shape,
  unitSystem,
  children,
  connectAction,
  updatePolylinePoint,
  insertPolylinePoint,
  appendPolylinePoint,
  removePolylinePoint,
  setHoveredWaypoint,
}: Props) {
  const t = useTranslations("inspector.polyline");
  const labels = useTranslations("shapes") as unknown as Translate;
  const design = useEditor((state) => state.track.design);
  const vertex = useEditor((state) => state.ui.vertexSelection);
  const select = useEditor((state) => state.setVertexSelection);
  const profile = useMemo(
    () => getRaceLineProfile(design, shape),
    [design, shape]
  );
  const idx = vertex?.shapeId === shape.id ? vertex.idx : -1;
  const point = shape.points[idx];
  const turns = useMemo(
    () => deriveTurns(shape.points, shape.closed),
    [shape.points, shape.closed]
  );
  const count = shape.points.length;
  const obstacle = point?.passage && design.shapeById[point.passage.obstacleId];
  const turn = turns[idx];
  function step(direction: -1 | 1) {
    const target = point ? idx + direction : direction === 1 ? 0 : count - 1;
    select({ shapeId: shape.id, idx: (target + count) % count });
  }
  const next = shape.points[idx + 1] ?? (shape.closed ? shape.points[0] : null);
  const run =
    point && next ? Math.hypot(next.x - point.x, next.y - point.y) : 0;
  const grade =
    point && next && run >= 0.5
      ? Math.round((100 * ((next.z ?? 0) - (point.z ?? 0))) / run)
      : null;
  const measure = (value: number) =>
    formatMeasurement(value, unitSystem, { precision: 1 });
  return (
    <>
      <div className="space-y-3">
        <h3 className="truncate text-sm font-semibold">
          {shape.name?.trim() || t("sectionTitle")}
        </h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
          <dl className="flex gap-5">
            <div>
              <dt className="text-muted-foreground">{t("length")}</dt>
              <dd className="font-medium">{measure(profile.length)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("points")}</dt>
              <dd className="font-medium">{profile.count}</dd>
            </div>
          </dl>{" "}
          <div className="font-medium">
            {profile.closed ? t("closed") : t("open")}
          </div>
          {connectAction}
        </div>
        {children}
      </div>
      {design.field.ceilingHeight !== undefined && (
        <HallReadout
          line={shape}
          ceiling={design.field.ceilingHeight}
          unitSystem={unitSystem}
        />
      )}
      <StartSection
        design={design}
        line={shape}
        profile={profile}
        unitSystem={unitSystem}
      />
      <div className="border-t pt-3">
        <ProfileChart
          shape={shape}
          profile={profile}
          selected={idx}
          measure={measure}
          onSelect={(idx) => select({ shapeId: shape.id, idx })}
          onHover={(index) =>
            setHoveredWaypoint(
              index === null ? null : { shapeId: shape.id, idx: index }
            )
          }
          onChange={(i, z) => updatePolylinePoint(shape.id, i, { z })}
        />
        {count > 0 && (
          <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2">
            <InspectorActionButton
              size="icon"
              aria-label={t("previousWaypoint")}
              title={t("previousWaypoint")}
              disabled={!!point && !shape.closed && idx === 0}
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </InspectorActionButton>
            <div
              className="min-w-0 text-center text-xs"
              aria-live="polite"
              aria-atomic="true"
            >
              <div className="font-medium tabular-nums">
                {point
                  ? t("currentWaypoint", { index: idx + 1, count })
                  : t("chooseWaypoint")}
              </div>
              {obstacle && (
                <div className="text-muted-foreground truncate">
                  {obstacle.name?.trim() ||
                    getShapeKindLabel(obstacle.kind, labels)}
                </div>
              )}
              {point &&
                isTurn(point) &&
                (mobileInline || shape.locked || turn?.clamped) && (
                  <div className="text-muted-foreground">
                    {turn?.clamped ? (
                      t("turnLimited", { radius: measure(turn.radius) })
                    ) : (
                      <>R {measure(point.turnRadius!)}</>
                    )}
                  </div>
                )}
              {point && shape.locked && <div>{measure(point.z ?? 0)}</div>}
            </div>
            <InspectorActionButton
              size="icon"
              aria-label={t("nextWaypoint")}
              title={t("nextWaypoint")}
              disabled={!!point && !shape.closed && idx === count - 1}
              onClick={() => step(1)}
            >
              <ChevronRight />
            </InspectorActionButton>
          </div>
        )}
        {point && !shape.locked && <PassageControl line={shape} index={idx} />}
        {point && !shape.locked && (
          <div className="mt-2 flex items-center gap-1 text-xs">
            {mobileInline ? (
              <>
                <span className="mr-auto">{t("elevation")}</span>
                <div className="w-16">
                  <MeasurementNum
                    key={idx}
                    ariaLabel={t("height", { index: idx + 1 })}
                    unitSystem={unitSystem}
                    valueMeters={point.z ?? 0}
                    minMeters={0}
                    onChange={(z) => updatePolylinePoint(shape.id, idx, { z })}
                  />
                </div>
              </>
            ) : (
              <span className="text-muted-foreground mr-auto">
                {grade !== null && t("gradeToNext", { grade })}
              </span>
            )}
            <InspectorActionButton
              size="icon"
              title={t("insertPointAfter")}
              aria-label={t("insertPointAfter")}
              onClick={() => {
                if (next) {
                  const row = point.flow
                    ? getPolyline2DDerived(shape).smoothSegmentPoints[idx]
                    : undefined;
                  insertPolylinePoint(
                    shape.id,
                    idx + 1,
                    row?.[Math.floor(row.length / 2)] ??
                      getInsertedWaypointMidpoint(point, next)
                  );
                } else
                  appendPolylinePoint(shape.id, getNextAppendedWaypoint(point));
                select({ shapeId: shape.id, idx: idx + 1 });
              }}
            >
              <Plus />
            </InspectorActionButton>
            <InspectorActionButton
              size="icon"
              danger
              disabled={profile.count <= 2}
              title={t("removePoint")}
              aria-label={t("removePoint")}
              onClick={() => {
                removePolylinePoint(shape.id, idx);
                select({ shapeId: shape.id, idx: Math.min(idx, count - 2) });
              }}
            >
              <Trash2 />
            </InspectorActionButton>
          </div>
        )}
      </div>
    </>
  );
}
