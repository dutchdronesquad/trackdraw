import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  List,
  Lock,
  PencilLine,
  Plus,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Spline,
  Trash2,
  TriangleAlert,
  Unlock,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { fitRaceLine } from "@/lib/track/flow-fit";
import { getOpeningElevations } from "@/lib/track/items/registry";
import {
  getPolyline2DDerived,
  getPolylineRouteWarnings,
} from "@/lib/track/polyline-derived";
import {
  coincidentWaypoints,
  nearestRaceLinePoint,
  passageAt,
} from "@/lib/track/race-line-points";
import { getRaceLineProfile, routeVisits } from "@/lib/track/race-line-profile";
import { MIN_TURN_RADIUS } from "@/lib/track/turns";
import { formatMeasurement, metersToFeet } from "@/lib/track/units";
import {
  parseWaypointValue,
  waypointGrip,
  waypointValue,
  type WaypointField,
} from "@/lib/track/waypoint-edit";
import type { PolylineShape } from "@/lib/types";
import { useEditor } from "@/store/editor";
import { useMobileDock } from "@/store/mobile-dock";
import { cn } from "@/lib/utils";
import { HeightProfile } from "./HeightProfile";
import { LapStrip } from "./LapStrip";
import { NumberKeys } from "./NumberKeys";
import { useObstacleName, ViewAction } from "./ObstaclePanel";
import {
  DockAction,
  DockBar,
  DockControl,
  DockDetails,
  DockHeader,
  DockPill,
  DockTitle,
} from "./parts";
import type { DockControls } from "./types";
import { ValueRuler } from "./ValueRuler";

function useLine(line: PolylineShape) {
  const patch = useEditor((state) => state.ui.liveShapePatches[line.id]);
  const design = useEditor((state) => state.track.design);
  const shown = useMemo(
    () => (patch ? ({ ...line, ...patch } as PolylineShape) : line),
    [line, patch]
  );
  const profile = useMemo(
    () => getRaceLineProfile(design, shown),
    [design, shown]
  );
  const visits = useMemo(() => routeVisits(profile), [profile]);
  return { shown, profile, visits };
}

function selectWaypoint(lineId: string, idx: number) {
  const editor = useEditor.getState();
  editor.setSegmentSelection(null);
  editor.setVertexSelection({ shapeId: lineId, idx });
}

export function LinePanel({
  line,
  controls,
}: {
  line: PolylineShape;
  controls: DockControls;
}) {
  const t = useTranslations("editor.mobileDock");
  const { unitSystem } = useMeasurementUnitSystem();
  const vertex = useEditor((state) => state.ui.vertexSelection);
  const segment = useEditor((state) => state.ui.segmentSelection);
  const { expanded, setExpanded } = useMobileDock();
  const { shown, profile, visits } = useLine(line);
  const check = useTrackCheck();
  const warnings = useMemo(
    () =>
      new Set(
        getPolylineRouteWarnings(line).flatMap((warning) =>
          warning.waypointIndex == null ? [] : [warning.waypointIndex]
        )
      ),
    [line]
  );
  const index =
    vertex?.shapeId === line.id && line.points[vertex.idx] ? vertex.idx : null;
  if (index !== null)
    return (
      <WaypointPanel
        line={line}
        shown={shown}
        index={index}
        profile={profile}
        visits={visits}
        controls={controls}
      />
    );

  const count = line.points.length;
  const issues = check?.report?.issues.length ?? 0;
  const done = {
    onClick: () => useEditor.getState().setSelection([]),
  };
  if (segment?.shapeId === line.id && !line.locked)
    return (
      <>
        <DockHeader>
          <DockTitle
            title={t("raceLine.between", {
              from: segment.segmentIndex + 1,
              to: ((segment.segmentIndex + 1) % count) + 1,
            })}
            detail={t("raceLine.title")}
          />
        </DockHeader>
        <DockBar canUndo={controls.canUndo} undo={controls.undo} done={done}>
          <DockPill
            className="bg-brand-primary-solid active:bg-brand-primary-solid mx-1 min-w-0 flex-1 border-transparent text-white"
            onClick={() => {
              const hit = nearestRaceLinePoint(
                line,
                segment.point,
                segment.segmentIndex
              );
              if (hit) insertWaypoint(line, hit.segmentIndex + 1, hit.point);
            }}
          >
            <Plus aria-hidden />
            <span className="truncate">{t("raceLine.insertHere")}</span>
          </DockPill>
        </DockBar>
      </>
    );

  return (
    <>
      <DockHeader expanded={expanded} onExpandedChange={setExpanded}>
        <DockTitle
          title={line.name || t("raceLine.title")}
          detail={[
            line.locked && t("locked"),
            t("raceLine.summary", {
              length: formatMeasurement(profile.length, unitSystem, {
                precision: 0,
              }),
              count,
            }),
          ]
            .filter(Boolean)
            .join(", ")}
        />
      </DockHeader>
      {expanded && (
        <TrackList
          line={line}
          index={null}
          profile={profile}
          visits={visits}
          controls={controls}
        />
      )}
      <DockControl>
        <LapStrip
          label={t("raceLine.profile")}
          profile={profile}
          visits={visits}
          warnings={warnings}
          onSelect={(i) => selectWaypoint(line.id, i)}
        />
      </DockControl>
      <DockBar canUndo={controls.canUndo} undo={controls.undo} done={done}>
        <DockAction
          icon={issues ? TriangleAlert : Check}
          tone={issues ? "warning" : undefined}
          label={
            issues
              ? t("raceLine.check", { count: issues })
              : t("raceLine.noIssues")
          }
          disabled={!issues}
          onClick={() => check?.show()}
        />
        <DockAction
          icon={List}
          label={t("track")}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        />
        <ViewAction controls={controls} />
      </DockBar>
    </>
  );
}

function insertWaypoint(
  line: PolylineShape,
  index: number,
  point: PolylineShape["points"][number]
) {
  useEditor.getState().insertPolylinePoint(line.id, index, point);
  selectWaypoint(line.id, index);
}

type LineData = ReturnType<typeof useLine>;

function WaypointPanel({
  line,
  shown,
  index,
  profile,
  visits,
  controls,
}: {
  line: PolylineShape;
  index: number;
  controls: DockControls;
} & LineData) {
  const t = useTranslations("editor.mobileDock");
  const { unitSystem } = useMeasurementUnitSystem();
  const { panel, expanded, setPanel, setExpanded } = useMobileDock();
  const name = useObstacleName();
  const short =
    typeof window !== "undefined" && window.innerHeight < 700 ? true : false;

  const locked = !!line.locked;
  const count = line.points.length;
  const point = shown.points[index];
  const grip = useMemo(() => waypointGrip(shown, index), [shown, index]);
  const curve = panel === "curve" && !!grip && !locked;
  const field: WaypointField = curve ? "turnRadius" : "z";
  const visit = visits.find((v) => v.index === index);
  const passes = coincidentWaypoints(line.points, index);
  const openings =
    visit &&
    (visit.shape.kind === "gate" ||
      visit.shape.kind === "ladder" ||
      visit.shape.kind === "divegate")
      ? getOpeningElevations(visit.shape)
      : [];

  // Typed digits belong to one waypoint and one value.
  const [keys, setKeys] = useState<{ owner: string; text: string } | null>(
    null
  );
  const owner = `${line.id}:${index}:${field}`;
  const typing = keys !== null && !locked;
  const text = keys?.owner === owner ? keys.text : "";

  const measure = (metres: number) =>
    formatMeasurement(metres, unitSystem, { precision: 1 });
  const unit = unitSystem === "metric" ? "m" : "ft";
  const plain = (metres: number) =>
    (unitSystem === "metric" ? metres : metersToFeet(metres)).toFixed(1);

  const cancelLive = () => useEditor.getState().clearLiveShapePatch(line.id);
  const live = (value: number | undefined) => {
    const base = curve ? fitRaceLine(line.points, line.closed) : line.points;
    useEditor.getState().setLiveShapePatch(line.id, {
      kind: "polyline",
      points: base.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    });
  };
  const commit = (value: number | undefined) => {
    const editor = useEditor.getState();
    editor.clearLiveShapePatch(line.id);
    editor.updatePolylinePoint(line.id, index, { [field]: value });
  };
  const commitKeys = () => {
    if (!text) return;
    const value = parseWaypointValue(field, text, unitSystem);
    if (value === null) cancelLive();
    else commit(value);
  };
  const go = (to: number) => {
    commitKeys();
    const next = line.closed
      ? (to + count) % count
      : Math.max(0, Math.min(count - 1, to));
    if (keys) setKeys({ owner: "", text: "" });
    selectWaypoint(line.id, next);
  };
  const toggleKeys = () => {
    if (locked) return;
    commitKeys();
    setKeys(typing ? null : { owner, text: "" });
    if (!typing) setExpanded(false);
  };
  // A map tap can move the selection while a number is half typed.
  const abandoned = keys && keys.owner && keys.owner !== owner;
  useEffect(() => {
    if (abandoned) useEditor.getState().clearLiveShapePatch(line.id);
  }, [abandoned, line.id]);
  useEffect(
    () => () => useEditor.getState().clearLiveShapePatch(line.id),
    [line.id]
  );

  const value = curve ? (grip?.radius ?? 0) : (point.z ?? 0);
  const automatic = curve && line.points[index].turnRadius === undefined;
  const detail = curve
    ? grip?.turn?.clamped
      ? t("waypoint.radiusLimited", { radius: measure(grip.radius) })
      : t("waypoint.radius")
    : visit
      ? t("waypoint.through", { obstacle: name(visit.shape).toLowerCase() })
      : t("waypoint.position", { index: index + 1, count });

  return (
    <>
      <DockHeader
        expanded={expanded}
        onExpandedChange={(open) => {
          if (typing) toggleKeys();
          setExpanded(open);
        }}
      >
        {passes.length > 1 && !curve ? (
          <div
            role="group"
            aria-label={t("waypoint.passages")}
            className="bg-muted flex min-w-0 flex-1 rounded-[11px] p-0.75"
          >
            {passes.map((i, order) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === index}
                aria-label={t("waypoint.passLabel", {
                  pass: order + 1,
                  index: i + 1,
                  height: measure(line.points[i].z ?? 0),
                })}
                onClick={() => go(i)}
                className="aria-pressed:bg-card aria-pressed:text-foreground text-muted-foreground focus-visible:ring-ring flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-1 text-[13px] font-semibold outline-none focus-visible:ring-2 aria-pressed:shadow-sm"
              >
                <ArrowRight
                  aria-hidden
                  className="text-brand-primary-text size-4 shrink-0"
                  strokeWidth={2.6}
                  style={{
                    rotate: `${passageAt(line, i)?.angle ?? 0}deg`,
                  }}
                />
                <span className="dock-side:hidden truncate max-[359px]:hidden">
                  {t("waypoint.passShort", { pass: order + 1 })}
                </span>
                <span className="dock-side:inline hidden max-[359px]:inline">
                  {t("waypoint.passOrdinal", { pass: order + 1 })}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <DockTitle
            title={t("waypoint.title", { index: index + 1 })}
            detail={detail}
          />
        )}
        <button
          type="button"
          disabled={locked}
          aria-label={`${t(curve ? "waypoint.editRadius" : "waypoint.editHeight")}, ${measure(value)}`}
          aria-expanded={typing}
          onClick={toggleKeys}
          className={cn(
            "border-border focus-visible:ring-ring flex h-11 min-w-18 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[11px] border px-2.5 outline-none focus-visible:ring-2 disabled:cursor-default",
            typing && "border-brand-primary ring-brand-primary ring-1"
          )}
        >
          <span className="text-lg font-semibold tabular-nums">
            {typing && text
              ? text
              : automatic
                ? t("waypoint.auto")
                : plain(value)}
          </span>
          {!(automatic && !text) && (
            <small className="text-muted-foreground text-xs">{unit}</small>
          )}
        </button>
      </DockHeader>
      {typing ? (
        <>
          <NumberKeys
            value={text}
            onChange={(next) => {
              setKeys({ owner, text: next });
              const parsed = next
                ? parseWaypointValue(field, next, unitSystem)
                : null;
              if (parsed === null) cancelLive();
              else live(parsed);
            }}
          />
          <DockBar
            canUndo={controls.canUndo}
            undo={() => {
              cancelLive();
              setKeys({ owner: "", text: "" });
              if (!text) controls.undo();
            }}
            done={{ onClick: toggleKeys }}
          >
            <DockPill
              className="mx-0.5 min-w-0 flex-1 px-1 max-[359px]:[&_svg]:hidden"
              disabled={!line.closed && index === 0}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft aria-hidden />
              <span className="truncate">{t("waypoint.previous")}</span>
            </DockPill>
            <DockPill
              className="mx-0.5 min-w-0 flex-1 px-1 max-[359px]:[&_svg]:hidden"
              disabled={!line.closed && index === count - 1}
              onClick={() => go(index + 1)}
            >
              <span className="truncate">{t("waypoint.next")}</span>
              <ChevronRight aria-hidden />
            </DockPill>
          </DockBar>
        </>
      ) : (
        <>
          {expanded && (
            <TrackList
              line={line}
              index={index}
              profile={profile}
              visits={visits}
              controls={controls}
            />
          )}
          <DockControl>
            {curve ? (
              <div className="dock-side:pl-3 flex items-center gap-2 pr-2 pl-4">
                <DockPill
                  aria-pressed={automatic}
                  onClick={() => commit(undefined)}
                >
                  {t("waypoint.auto")}
                </DockPill>
                <ValueRuler
                  label={t("waypoint.radius")}
                  value={point.turnRadius ?? value}
                  valueText={measure(value)}
                  unit={0.1}
                  spacing={8}
                  major={10}
                  min={MIN_TURN_RADIUS}
                  format={(metres) =>
                    unitSystem === "metric"
                      ? Number(metres.toFixed(1)).toString()
                      : metersToFeet(metres).toFixed(1)
                  }
                  onLive={(next) => live(waypointValue("turnRadius", next))}
                  onCommit={(next) => commit(waypointValue("turnRadius", next))}
                  onCancel={cancelLive}
                />
              </div>
            ) : (
              <HeightProfile
                key={line.id}
                label={t("waypoint.height", { index: index + 1 })}
                valueText={measure(point.z ?? 0)}
                profile={profile}
                visits={visits}
                index={index}
                compact={controls.side || short}
                disabled={locked}
                openings={openings}
                onSelect={(i) => selectWaypoint(line.id, i)}
                onEdit={toggleKeys}
                onLive={live}
                onCommit={commit}
                onCancel={cancelLive}
              />
            )}
          </DockControl>
          <DockBar
            canUndo={controls.canUndo}
            undo={controls.undo}
            done={{ onClick: () => useEditor.getState().setSelection([]) }}
          >
            <DockAction
              icon={Spline}
              label={t("waypoint.curve")}
              aria-pressed={curve}
              disabled={!grip || locked}
              onClick={() => setPanel(curve ? null : "curve")}
            />
            <DockAction
              icon={Plus}
              label={t("waypoint.insert")}
              disabled={locked || count < 2}
              onClick={() => {
                const leg =
                  !line.closed && index === count - 1 ? index - 1 : index;
                const samples =
                  getPolyline2DDerived(line).smoothSegmentPoints[leg];
                const middle = samples?.[Math.floor(samples.length / 2)];
                const hit =
                  middle &&
                  nearestRaceLinePoint(line, { x: middle.x, y: middle.y }, leg);
                if (hit) insertWaypoint(line, leg + 1, hit.point);
              }}
            />
            <ViewAction controls={controls} />
            <DockAction
              icon={Trash2}
              tone="danger"
              label={t("delete")}
              disabled={locked || count <= 2}
              onClick={() => {
                useEditor.getState().removePolylinePoint(line.id, index);
                selectWaypoint(line.id, Math.min(index, count - 2));
              }}
            />
          </DockBar>
        </>
      )}
    </>
  );
}

/** Waypoints and obstacles in flying order, with the tools for the whole line. */
function TrackList({
  line,
  index,
  profile,
  visits,
  controls,
}: {
  line: PolylineShape;
  index: number | null;
  controls: DockControls;
} & Omit<LineData, "shown">) {
  const t = useTranslations("editor.mobileDock");
  const { unitSystem } = useMeasurementUnitSystem();
  const name = useObstacleName();
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView?.({ block: "center" });
  }, [index]);
  const rows = [
    ...profile.handles.map((handle, i) => ({ d: handle.d, i, visit: null })),
    ...visits.map((visit) => ({ d: visit.d - 0.001, i: -1, visit })),
  ].sort((a, b) => a.d - b.d);
  const editor = useEditor.getState();
  const row =
    "hover:bg-muted/60 focus-visible:ring-ring flex h-11 w-full cursor-pointer items-center gap-3 px-4 text-left text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset dock-side:px-3";
  return (
    <DockDetails>
      <div className="dock-side:px-3 flex flex-wrap gap-2 px-4 py-3 *:grow">
        {!line.locked && (
          <>
            <DockPill onClick={() => editor.reversePolylinePoints(line.id)}>
              <ArrowLeftRight aria-hidden />
              {t("raceLine.reverse")}
            </DockPill>
            {!line.closed && (
              <DockPill onClick={() => controls.resumeDrawing(line.id)}>
                <PencilLine aria-hidden />
                {t("raceLine.continue")}
              </DockPill>
            )}
            {!line.closed && line.points.length > 2 && (
              <DockPill onClick={() => editor.closePolyline(line.id)}>
                <RefreshCw aria-hidden />
                {t("raceLine.close")}
              </DockPill>
            )}
          </>
        )}
        <DockPill onClick={controls.toggleLock}>
          {line.locked ? <Unlock aria-hidden /> : <Lock aria-hidden />}
          {t(line.locked ? "unlock" : "lock")}
        </DockPill>
        <DockPill onClick={controls.openInspector}>
          <SlidersHorizontal aria-hidden />
          {t("allSettings")}
        </DockPill>
        <DockPill
          onClick={() => {
            editor.setSelection([]);
            controls.openInspector();
          }}
        >
          <Settings2 aria-hidden />
          {t("trackSettings")}
        </DockPill>
        {!line.locked && (
          <DockPill
            className="text-destructive"
            onClick={() => editor.removeShapes([line.id])}
          >
            <Trash2 aria-hidden />
            {t("raceLine.deleteLine")}
          </DockPill>
        )}
      </div>
      {rows.map(({ i, visit }) =>
        visit ? (
          <button
            key={`${visit.shape.id}-${visit.current}`}
            type="button"
            className={row}
            onClick={() => editor.setSelection([visit.shape.id])}
          >
            <span className="bg-foreground text-background grid h-5.5 min-w-5.5 shrink-0 place-items-center rounded-full px-1 text-xs font-semibold tabular-nums">
              {visit.number}
            </span>
            <span className="truncate font-medium">
              {name(visit.shape).replace(/ \d+$/, "")}
            </span>
            {visit.total > 1 && (
              <span className="text-muted-foreground shrink-0 text-[13px]">
                {t("raceLine.pass", {
                  current: visit.current,
                  total: visit.total,
                })}
              </span>
            )}
          </button>
        ) : (
          <button
            key={i}
            ref={i === index ? active : undefined}
            type="button"
            aria-current={i === index}
            className={cn(row, "aria-[current=true]:bg-brand-primary/16")}
            onClick={() => selectWaypoint(line.id, i)}
          >
            <CircleDot
              aria-hidden
              className="text-brand-primary-text mx-0.5 size-4.5 shrink-0"
            />
            {t("waypoint.title", { index: i + 1 })}
            <span className="text-muted-foreground ml-auto text-[13px] tabular-nums">
              {formatMeasurement(line.points[i].z ?? 0, unitSystem, {
                precision: 1,
              })}
            </span>
          </button>
        )
      )}
    </DockDetails>
  );
}
