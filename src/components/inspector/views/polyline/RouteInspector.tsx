import { deriveTurns, isTurn, DEFAULT_TURN_RADIUS } from "@/lib/track/turns";
import { useMemo, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { Diamond, Plus, Trash2 } from "lucide-react";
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
  const segment = useEditor((state) => state.ui.segmentSelection);
  const turns = useMemo(
    () => deriveTurns(shape.points, shape.closed),
    [shape.points, shape.closed]
  );
  const rows = [
    ...profile.passages.map((p) => ({ d: p.d, passage: p })),
    ...profile.handles.flatMap((h, index) =>
      isTurn(shape.points[index]) ? [{ d: h.d, index }] : []
    ),
  ].sort((a, b) => a.d - b.d);
  function addTurn() {
    const pts = shape.points;
    const count = shape.closed ? pts.length : pts.length - 1;
    const selected = segment?.shapeId === shape.id ? segment.segmentIndex : idx;
    let edge = selected;
    if (edge < 0 || edge >= count) {
      let longest = -1;
      for (let i = 0; i < count; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length];
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        if (distance > longest) {
          edge = i;
          longest = distance;
        }
      }
    }
    const a = pts[edge],
      b = pts[(edge + 1) % pts.length];
    if (!a || !b) return;
    const mid = getInsertedWaypointMidpoint(a, b);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    // Bend away from the adjacent circle so a new vertex doesn't land
    // on the returning leg of a hairpin.
    const center =
      turns[edge]?.center ?? turns[(edge + 1) % pts.length]?.center;
    const side =
      center && (b.x - a.x) * (center.y - a.y) > (b.y - a.y) * (center.x - a.x)
        ? -1
        : 1;
    const offset =
      (side * Math.min(DEFAULT_TURN_RADIUS, length / 2)) / (length || 1);
    insertPolylinePoint(shape.id, edge + 1, {
      ...mid,
      x: mid.x - (b.y - a.y) * offset,
      y: mid.y + (b.x - a.x) * offset,
      turnRadius: DEFAULT_TURN_RADIUS,
    });
    select({ shapeId: shape.id, idx: edge + 1 });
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
        {point && !shape.locked && (
          <div className="mt-2 flex items-center gap-1 text-xs">
            <span className="mr-auto">{t("point", { index: idx + 1 })}</span>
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
                if (next)
                  insertPolylinePoint(
                    shape.id,
                    idx + 1,
                    getInsertedWaypointMidpoint(point, next)
                  );
                else
                  appendPolylinePoint(shape.id, getNextAppendedWaypoint(point));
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
        )}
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
              turn = turns[index];
            return (
              <Button
                key={"turn-" + index}
                variant="ghost"
                className="h-auto min-h-9 w-full justify-start gap-2 rounded-none border-t px-0 text-xs"
                aria-pressed={idx === index}
                onClick={() => select({ shapeId: shape.id, idx: index })}
              >
                <Diamond className="size-4 text-violet-500" />
                {t("turn")}
                <span className="ml-auto text-right font-mono">
                  R {measure(shape.points[index].turnRadius!)}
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
          return (
            <Button
              key={i}
              variant="ghost"
              className="h-10 w-full justify-start gap-2 rounded-none border-t px-0 text-xs lg:h-8"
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
        {!shape.locked && shape.points.length >= 2 && (
          <Button
            variant="ghost"
            onClick={addTurn}
            className="w-full justify-start gap-2 px-0 text-xs"
          >
            <Plus />
            {t("addTurn")}
          </Button>
        )}
      </div>
    </>
  );
}
