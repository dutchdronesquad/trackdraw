import { getPolyline2DDerived } from "@/lib/track/polyline-derived";
import { deriveTurns, isTurn } from "@/lib/track/turns";
import { createPortal } from "react-dom";
import { MobileRouteControls } from "./mobile-route-controls";
import {
  useContext,
  useLayoutEffect,
  useRef,
  useMemo,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl";
import { Circle, Diamond, Plus, Trash2, ChevronRight } from "lucide-react";
import { useEditor } from "@/store/editor";
import { Button } from "@/components/ui/button";
import { MeasurementNum } from "@/components/inspector/shared";
import {
  getInsertedWaypointMidpoint,
  getNextAppendedWaypoint,
} from "@/lib/inspector/single/view-model";
import { getRaceLineProfile, routeVisits } from "@/lib/track/race-line-profile";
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
  | "setSelection"
> & {
  shape: PolylineShape;
  unitSystem: MeasurementUnitSystem;
  children: ReactNode;
};
export function RouteInspector({
  shape,
  unitSystem,
  children,
  setSelection,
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
  const mobile = useContext(MobileRouteControls);
  const visits = useMemo(() => routeVisits(profile), [profile]);
  const active = idx >= 0 ? visits.find((v) => v.index === idx) : undefined;
  const visitName = (v: (typeof visits)[number]) =>
    v.shape.name?.trim() || getShapeKindLabel(v.shape.kind, labels);
  const pass = (v: (typeof visits)[number]) =>
    t("visit", { current: v.current, total: v.total });
  const selectedRow = useRef<HTMLButtonElement>(null);
  const pin = mobile?.pin,
    body = mobile?.body,
    saved = mobile?.saved;
  useLayoutEffect(() => {
    const scroller = body?.current;
    if (!pin || !scroller || !saved) return;
    const index = useEditor.getState().ui.vertexSelection?.idx ?? -1;
    const last = saved.current;
    const row = selectedRow.current;
    if (last?.id === shape.id && last.index === index)
      scroller.scrollTo(0, last.top);
    else if (row)
      scroller.scrollBy(
        0,
        row.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top -
          (scroller.clientHeight - row.offsetHeight) / 2
      );
    return () => {
      saved.current = {
        id: shape.id,
        index: useEditor.getState().ui.vertexSelection?.idx ?? -1,
        top: scroller.scrollTop,
      };
    };
  }, [pin, body, saved, shape.id]);
  const rows = [
    ...visits.map((p) => ({ d: p.d, passage: p })),
    ...profile.handles.map((h, index) => ({ d: h.d, index })),
  ].sort((a, b) => a.d - b.d);
  const next = shape.points[idx + 1] ?? (shape.closed ? shape.points[0] : null);
  const measure = (value: number) =>
    formatMeasurement(value, unitSystem, { precision: 1 });
  const controls = point && !shape.locked && (
    <div
      className={
        mobile
          ? "flex items-center gap-1 border-b px-3 py-2 text-xs [&_button]:size-11 [&_input]:h-11 [&_input]:px-1.5 [&_input]:text-base"
          : "mt-2 flex items-center gap-1 text-xs"
      }
    >
      <span className="mr-auto min-w-0">
        <span className={mobile ? "block truncate font-semibold" : undefined}>
          {t("point", { index: idx + 1 })}
        </span>
        {mobile && active && (
          <span className="text-muted-foreground block truncate">
            {visitName(active)} #{active.number}
            {active.total > 1 && (
              <span className="block font-medium text-blue-600 dark:text-blue-400">
                {pass(active)}
              </span>
            )}
          </span>
        )}
      </span>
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
      {mobile && (
        <span className="text-muted-foreground">
          {unitSystem === "metric" ? "m" : "ft"}
        </span>
      )}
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
          } else appendPolylinePoint(shape.id, getNextAppendedWaypoint(point));
          select({ shapeId: shape.id, idx: idx + 1 });
        }}
      >
        <Plus />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        disabled={profile.count <= 2}
        title={t("removePoint")}
        aria-label={t("removePoint")}
        onClick={() => {
          removePolylinePoint(shape.id, idx);
          select(null);
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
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
      <div className="border-t pt-3">
        <ProfileChart
          shape={shape}
          profile={profile}
          selectOnRelease={!!mobile}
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
        {mobile ? pin && createPortal(controls, pin) : controls}
      </div>
      <div className="border-t pt-3">
        <h4 className="text-muted-foreground mb-2 text-[11px] font-semibold tracking-wider uppercase">
          {t("route")}
        </h4>
        {rows.length === 0 && (
          <p className="text-muted-foreground text-xs">{t("empty")}</p>
        )}
        {rows.map((row, i) => {
          if ("index" in row) {
            const index = row.index,
              turn = turns[index],
              wp = shape.points[index],
              Icon = isTurn(wp) ? Diamond : Circle;
            return (
              <Button
                ref={idx === index ? selectedRow : undefined}
                key={"waypoint-" + index}
                variant="ghost"
                className="h-auto min-h-11 w-full justify-start gap-2 rounded-none border-t px-0 text-xs aria-pressed:bg-blue-500/15 lg:min-h-9"
                aria-pressed={idx === index}
                onClick={() => select({ shapeId: shape.id, idx: index })}
              >
                <Icon className="size-4 text-[#2465f5]" />
                {t("waypoint")} {index + 1}
                <span className="ml-auto text-right font-mono">
                  {isTurn(wp) && (
                    <span className="mr-3 text-blue-600 dark:text-blue-400">
                      R {measure(wp.turnRadius!)}
                    </span>
                  )}{" "}
                  {measure(wp.z ?? 0)}
                  {turn?.clamped && (
                    <span className="block font-sans text-amber-600 dark:text-amber-400">
                      {t("turnLimited", { radius: measure(turn.radius) })}
                    </span>
                  )}
                </span>
              </Button>
            );
          }
          const { shape: obstacle, number, z } = row.passage;
          const visit = row.passage;
          if (mobile && visit.total > 1 && visit.index >= 0 && !shape.locked)
            return (
              <div
                className="flex items-center border-t"
                key={obstacle.id + "-" + visit.current}
              >
                <Button
                  variant="ghost"
                  className="h-11 min-w-0 flex-1 justify-start gap-2 px-1 text-xs aria-pressed:bg-blue-500/15"
                  aria-pressed={idx === visit.index}
                  onClick={() =>
                    select({ shapeId: shape.id, idx: visit.index })
                  }
                >
                  <span className="bg-foreground text-background grid size-4 shrink-0 place-items-center rounded-full text-[10px]">
                    {number}
                  </span>
                  <span className="truncate">{visitName(visit)}</span>
                  <span className="text-muted-foreground">{pass(visit)}</span>
                  <span className="ml-auto font-mono">{measure(z)}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label={t("inspectObstacle", {
                    name: visitName(visit),
                    number,
                  })}
                  onClick={() => setSelection([obstacle.id])}
                >
                  <ChevronRight />
                </Button>
              </div>
            );
          return (
            <Button
              key={i}
              variant="ghost"
              className="h-10 w-full justify-start gap-2 rounded-none border-t px-0 text-xs aria-pressed:bg-blue-500/15 lg:h-8"
              onClick={() => setSelection([obstacle.id])}
            >
              <span className="bg-foreground text-background grid size-4 shrink-0 place-items-center rounded-full text-[10px]">
                {number}
              </span>
              <span
                className="size-2.5 shrink-0 rounded-xs border"
                style={{ backgroundColor: obstacle.color ?? "#3b82f6" }}
              />
              <span className="truncate">
                {obstacle.name?.trim() ||
                  getShapeKindLabel(obstacle.kind, labels)}
              </span>
              <span className="text-muted-foreground ml-auto font-mono">
                {measure(z)}
              </span>
            </Button>
          );
        })}
      </div>
    </>
  );
}
