import { StartSection } from "./StartSection";
import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { deriveTurns, isTurn } from "@/lib/track/turns";
import { useMemo, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useEditor } from "@/store/editor";
import { Button } from "@/components/ui/button";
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
  shape: PolylineShape;
  unitSystem: MeasurementUnitSystem;
  children: ReactNode;
};
export function RouteInspector({
  shape,
  unitSystem,
  children,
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
  const measure = (value: number) =>
    formatMeasurement(value, unitSystem, { precision: 1 });
  return (
    <>
      <div className="space-y-3">
        <h3 className="truncate text-sm font-semibold">
          {shape.name?.trim() || t("sectionTitle")}
        </h3>
        <div className="flex items-center gap-5 text-xs tabular-nums">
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
        </div>
        {children}
      </div>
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
            <Button
              variant="outline"
              size="icon"
              aria-label={t("previousWaypoint")}
              title={t("previousWaypoint")}
              disabled={!!point && !shape.closed && idx === 0}
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </Button>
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
              {point && isTurn(point) && (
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
            <Button
              variant="outline"
              size="icon"
              aria-label={t("nextWaypoint")}
              title={t("nextWaypoint")}
              disabled={!!point && !shape.closed && idx === count - 1}
              onClick={() => step(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
        {point && !shape.locked && (
          <div className="mt-2 flex items-center gap-1 text-xs">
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
            <Button
              variant="ghost"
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
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hover:bg-destructive/10 hover:text-destructive"
              disabled={profile.count <= 2}
              title={t("removePoint")}
              aria-label={t("removePoint")}
              onClick={() => {
                removePolylinePoint(shape.id, idx);
                select({ shapeId: shape.id, idx: Math.min(idx, count - 2) });
              }}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
