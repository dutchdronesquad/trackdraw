import { coincidentWaypoints, passageAt } from "@/lib/track/race-line-points";
import { fitRaceLine } from "@/lib/track/flow-fit";
import { WaypointProfile } from "./WaypointProfile";
import { FlowGrip } from "./FlowGrip";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useTranslations } from "use-intl";
import {
  Check,
  ArrowRight,
  X,
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  ChartArea,
  ChevronDown,
  Minus,
  Plus,
  MoveHorizontal,
  Trash2,
} from "lucide-react";
import dock from "@/components/editor/mobile/MobileDock.module.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { useEditor } from "@/store/editor";
import type { PolylineShape } from "@/lib/types";
import { metersToFeet } from "@/lib/track/units";
import {
  parseWaypointValue,
  waypointGrip,
  waypointValue,
  type WaypointField,
} from "@/lib/track/waypoint-edit";
import { WaypointGrip } from "./WaypointGrip";

type Props = {
  onInspect?: () => void;
  onProfileTop?: (top: number | undefined) => void;
  path: PolylineShape;
  idx: number;
  mobile: boolean;
  pixelsPerMeter: number;
  anchor: { x: number; y: number; width: number; height: number };
  panBy: (dy: number, dx?: number) => void;
};

function useWaypointDrag(path: PolylineShape, idx: number) {
  const session = useRef<{
    pointer: number;
    field: WaypointField;
    fromX: number;
    fromY: number;
    value: number | undefined;
    project: (dx: number, dy: number) => number;
    points: PolylineShape["points"];
    moved: boolean;
  } | null>(null);
  const id = path.id;
  useEffect(
    () => () => {
      if (session.current?.moved) useEditor.getState().clearLiveShapePatch(id);
      session.current = null;
    },
    [id, idx]
  );
  function finish(pointer: number, commit: boolean) {
    const active = session.current;
    if (!active || pointer !== active.pointer) return;
    session.current = null;
    if (!active.moved) return;
    const editor = useEditor.getState();
    editor.clearLiveShapePatch(id);
    if (commit)
      editor.updatePolylinePoint(id, idx, { [active.field]: active.value });
  }
  return (
    field: WaypointField,
    project: (dx: number, dy: number) => number
  ) => ({
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0 || session.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      session.current = {
        pointer: e.pointerId,
        field,
        fromX: e.clientX,
        fromY: e.clientY,
        value: path.points[idx][field],
        points:
          field === "turnRadius"
            ? fitRaceLine(path.points, path.closed)
            : path.points,
        project,
        moved: false,
      };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const active = session.current;
      if (!active || active.pointer !== e.pointerId) return;
      const dx = e.clientX - active.fromX,
        dy = e.clientY - active.fromY;
      if (!active.moved && Math.hypot(dx, dy) < 3) return;
      const value = waypointValue(active.field, active.project(dx, dy));
      if (active.value === value) return;
      active.value = value;
      active.moved = true;
      useEditor.getState().setLiveShapePatch(id, {
        kind: "polyline",
        points: active.points.map((p, i) =>
          i === idx ? { ...p, [active.field]: value } : p
        ),
      });
    },
    onPointerUp: (e: PointerEvent) => finish(e.pointerId, true),
    onPointerCancel: (e: PointerEvent) => finish(e.pointerId, false),
    onLostPointerCapture: (e: PointerEvent) => finish(e.pointerId, false),
  });
}

type Drag = ReturnType<typeof useWaypointDrag>;

function ValueField({
  navigation,
  mobile,
  editing,
  onEdit,
  field,
  label,
  value,
  initial,
  disabledReason,
  drag,
  apply,
}: {
  mobile: boolean;
  navigation?: {
    idx: number;
    count: number;
    closed: boolean;
    select: (idx: number) => void;
    jump: React.Ref<(idx: number) => void>;
    toggle: React.ReactNode;
    profileOpen: boolean;
  };
  editing: WaypointField | null;
  onEdit: (field: WaypointField | null) => void;
  field: WaypointField;
  label: string;
  value?: number;
  initial: number;
  disabledReason?: string;
  drag: Drag;
  apply: (v: number | undefined) => void;
}) {
  const t = useTranslations("editor.raceLinePoint");
  const { unitSystem } = useMeasurementUnitSystem();
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const [draftIndex, setDraftIndex] = useState(navigation?.idx);
  if (draftIndex !== navigation?.idx) {
    setDraftIndex(navigation?.idx);
    setDraft(null);
    setInvalid(false);
  }
  useLayoutEffect(() => {
    if (
      navigation?.idx !== undefined &&
      input.current === document.activeElement
    )
      input.current?.select();
  }, [navigation?.idx]);
  const [tip, setTip] = useState(false);
  const imperial = unitSystem === "imperial";
  const text =
    value === undefined
      ? t("auto")
      : (imperial ? metersToFeet(value) : value).toFixed(1);
  const reason = disabledReason;
  const cancel = useRef(false);
  const unit = imperial ? "ft" : "m";
  const radius = field === "turnRadius";
  const action =
    "size-11 shrink-0 rounded-2xl bg-white/10 text-white hover:bg-white/20 hover:text-white";
  useImperativeHandle(navigation?.jump, () => jump);
  if (mobile && editing && editing !== field) return null;
  if (mobile && !editing) {
    return (
      <div key="summary" className="relative min-w-0 flex-1">
        <Button
          variant="ghost"
          className="h-12 w-full flex-col gap-0 rounded-2xl bg-white/8 px-1 text-white hover:bg-white/15 hover:text-white aria-disabled:opacity-50"
          aria-disabled={!!reason}
          onClick={() => (reason ? setTip(!tip) : onEdit(field))}
          onBlur={() => setTip(false)}
        >
          <span className="max-w-full truncate text-[11px] text-white/70">
            {label}
          </span>
          <span className="font-semibold tabular-nums">
            {reason ? "—" : value === undefined ? text : text + " " + unit}
          </span>
        </Button>
        {tip && reason && (
          <span
            role="tooltip"
            className="absolute bottom-full left-0 mb-3 w-52 rounded-xl bg-slate-950 px-3 py-2 text-white"
          >
            {reason}
          </span>
        )}
      </div>
    );
  }
  function step(direction: number) {
    const next = waypointValue(field, initial + direction * 0.1);
    if (next !== value) apply(next);
  }
  function commit() {
    if (draft !== null && !cancel.current) {
      const next = parseWaypointValue(field, draft, unitSystem);
      if (next === null) return false;
      if (next !== value) apply(next);
    }
    return true;
  }
  function jump(next: number) {
    if (!navigation) return;
    if (!commit()) {
      setInvalid(true);
      input.current?.select();
      return;
    }
    navigation.select(next);
  }
  function move(direction: number) {
    if (navigation)
      jump((navigation.idx + direction + navigation.count) % navigation.count);
  }
  return (
    <>
      {navigation && !navigation.profileOpen && (
        <div className="flex w-full items-center gap-1">
          <Button
            variant="ghost"
            className="h-11 min-w-0 flex-1 gap-1 rounded-2xl bg-white/10 px-1 text-xs hover:bg-white/20 hover:text-white"
            disabled={!navigation.closed && navigation.idx === 0}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => move(-1)}
          >
            <ChevronLeft />
            <span className="truncate">{t("previousPoint")}</span>
          </Button>
          {navigation.toggle}
          <span
            aria-live="polite"
            className="min-w-0 flex-1 truncate text-center font-medium tabular-nums"
          >
            {t("pointCount", {
              index: navigation.idx + 1,
              total: navigation.count,
            })}
          </span>
          <Button
            variant="ghost"
            className="h-11 min-w-0 flex-1 gap-1 rounded-2xl bg-white/10 px-1 text-xs hover:bg-white/20 hover:text-white"
            disabled={
              !navigation.closed && navigation.idx === navigation.count - 1
            }
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => move(1)}
          >
            <span className="truncate">{t("nextPoint")}</span>
            <ChevronRight />
          </Button>
        </div>
      )}
      <div
        className={
          mobile
            ? "flex min-w-0 flex-1 items-center gap-1 max-[360px]:gap-0"
            : "relative flex min-w-0 items-center gap-1"
        }
      >
        {mobile && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 shrink-0 rounded-2xl text-white hover:bg-white/10 hover:text-white"
              aria-label={t("back")}
              onClick={() => onEdit(null)}
            >
              <ChevronLeft />
            </Button>
            {radius && (
              <Button
                variant="ghost"
                className="h-11 w-11 shrink-0 rounded-2xl px-0 text-xs text-white hover:bg-white/10 hover:text-white"
                onClick={() => apply(undefined)}
              >
                {t("auto")}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className={action}
              aria-label={t(radius ? "decreaseRadius" : "lower")}
              disabled={!radius && initial === 0}
              onClick={() => step(-1)}
            >
              <Minus />
            </Button>
          </>
        )}
        <div
          className={
            mobile
              ? "flex min-w-0 flex-1 flex-col items-center"
              : reason
                ? "pointer-events-none flex items-center gap-1 opacity-40"
                : "flex items-center gap-1"
          }
        >
          <span
            {...(!reason ? drag(field, (dx) => initial + dx / 40) : {})}
            className={
              mobile
                ? "max-w-full touch-none truncate text-[11px] text-white/70 select-none"
                : "flex h-10 cursor-ew-resize touch-none items-center gap-1 font-medium select-none"
            }
          >
            {!mobile && (
              <MoveHorizontal className="text-muted-foreground size-3.5" />
            )}
            {label}
            {mobile && " (" + unit + ")"}
          </span>
          {invalid && (
            <span
              role="alert"
              className="absolute bottom-full left-1/2 z-10 mb-1 w-max max-w-full -translate-x-1/2 rounded-lg bg-rose-950 px-3 py-2 text-white"
            >
              {t("invalidHeight")}
            </span>
          )}
          <Input
            ref={input}
            aria-invalid={invalid}
            aria-label={label}
            type="text"
            inputMode="decimal"
            disabled={!!reason}
            className={
              mobile
                ? "h-7 min-w-0 border-none px-0 text-center text-base text-white tabular-nums shadow-none focus-visible:ring-white/70 md:text-base"
                : "bg-muted h-9 w-[3.4rem] px-0.5 text-center text-base tabular-nums md:text-sm"
            }
            value={draft ?? text}
            onFocus={(e) => {
              cancel.current = false;
              e.currentTarget.select();
            }}
            onChange={(e) => {
              setInvalid(false);
              setDraft(e.target.value);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape" || e.key === "Enter") {
                e.preventDefault();
                cancel.current = e.key === "Escape";
                e.currentTarget.blur();
              }
            }}
            onBlur={() => {
              commit();
              setInvalid(false);
              setDraft(null);
            }}
          />
          {!mobile && (
            <span className="text-muted-foreground w-3">
              {value !== undefined && unit}
            </span>
          )}
        </div>
        {mobile && (
          <Button
            variant="ghost"
            size="icon"
            className={action}
            aria-label={t(radius ? "increaseRadius" : "raise")}
            disabled={initial >= 100}
            onClick={() => step(1)}
          >
            <Plus />
          </Button>
        )}
        {reason && (
          <>
            <button
              type="button"
              className="absolute inset-0"
              aria-label={reason}
              onPointerEnter={() => setTip(true)}
              onPointerLeave={() => setTip(false)}
              onFocus={() => setTip(true)}
              onBlur={() => setTip(false)}
              onClick={() => setTip(true)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setTip(false);
              }}
            />
            {tip && (
              <span
                role="tooltip"
                className="bg-foreground text-background absolute bottom-full left-0 mb-3 w-52 rounded-md p-2"
              >
                {reason}
              </span>
            )}
          </>
        )}
      </div>
    </>
  );
}

export function WaypointEditor({
  onInspect,
  onProfileTop,
  path,
  idx,
  mobile,
  anchor,
  pixelsPerMeter,
  panBy,
}: Props) {
  const t = useTranslations("editor.raceLinePoint");
  const { unitSystem } = useMeasurementUnitSystem();
  const inspector = useTranslations("editor.mobilePanels.editorPanels");
  const done = useTranslations("editor.drawingBar");
  const tLine = useTranslations("editor.mobileLine");
  const visits = mobile ? coincidentWaypoints(path.points, idx) : [];
  const chart = useTranslations("inspector.elevationChart");
  const [expanded, setExpanded] = useState(false);
  const jump = useRef<((idx: number) => void) | null>(null);
  const [editing, setEditing] = useState<WaypointField | null>(null);
  const [previousIndex, setPreviousIndex] = useState(idx);
  if (previousIndex !== idx) {
    setPreviousIndex(idx);
    if (editing === "turnRadius") setEditing(null);
  }
  const heightMode = mobile && editing === "z";
  const point = path.points[idx];
  const grip = useMemo(() => waypointGrip(path, idx), [path, idx]);
  const drag = useWaypointDrag(path, idx);
  const bar = useRef<HTMLDivElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = useState(0);
  const canShow =
    mobile &&
    editing !== "turnRadius" &&
    path.points.length > 1 &&
    anchor.height - keyboard >= 330;
  const showProfile = expanded && canShow;
  const passageInset = showProfile ? 108 : visits.length > 1 ? 60 : 0;
  const toggle = canShow && (
    <Button
      size="icon"
      variant="ghost"
      className="size-11 shrink-0 rounded-2xl hover:bg-white/10 hover:text-white aria-expanded:bg-white/10 aria-expanded:text-white"
      aria-expanded={showProfile}
      aria-label={chart("title")}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => setExpanded(!expanded)}
    >
      {showProfile ? <ChevronDown /> : <ChartArea />}
    </Button>
  );
  const select = (next: number) =>
    useEditor.getState().setVertexSelection({ shapeId: path.id, idx: next });
  const endpoint =
    !path.closed && (idx === 0 || idx === path.points.length - 1);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!mobile || !viewport) return;
    const resize = () => {
      setKeyboard(
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      );
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [mobile]);
  // Share the actual edge with the obstacle labels, including safe area and keyboard.
  useLayoutEffect(() => {
    if (!showProfile || !onProfileTop || !panels.current) return;
    onProfileTop(panels.current.getBoundingClientRect().top);
    return () => onProfileTop(undefined);
  }, [
    showProfile,
    onProfileTop,
    keyboard,
    anchor.height,
    anchor.width,
    passageInset,
    heightMode,
    idx,
    grip?.turn?.clamped,
  ]);
  // Reveal the point on navigation and viewport changes without fighting manual pans.
  const revealPoint = useEffectEvent(() => {
    if (!bar.current || (!keyboard && !heightMode && !showProfile)) return;
    const bounds = bar.current.getBoundingClientRect();
    const canvas = bar.current.parentElement?.getBoundingClientRect();
    const y = (canvas?.top ?? 0) + anchor.y;
    const top =
      (window.visualViewport?.offsetTop ?? 0) +
      (heightMode || showProfile ? 175 : 56);
    const bottom =
      showProfile && panels.current
        ? panels.current.getBoundingClientRect().top - 36
        : bounds.top - passageInset - (heightMode ? 36 : 125);
    let dy = Math.max(Math.min(top, bottom), Math.min(bottom, y)) - y;
    // Keep the full route above the profile when it fits, without changing zoom.
    // On a close-up or with the keyboard open, follow only the selected point.
    if (showProfile && !keyboard && point) {
      let minY = y,
        maxY = y;
      for (const waypoint of path.points) {
        const py = y + (waypoint.y - point.y) * pixelsPerMeter;
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
      if (maxY - minY <= bottom - top)
        dy = Math.max(top - minY, Math.min(0, bottom - maxY));
    }
    const dx =
      heightMode || showProfile
        ? Math.max(32, Math.min(anchor.width - 32, anchor.x)) - anchor.x
        : 0;
    if (Math.abs(dy) > 1 || Math.abs(dx) > 1) panBy(dy, dx);
  });
  useLayoutEffect(() => {
    revealPoint();
  }, [keyboard, anchor.width, anchor.height, passageInset, heightMode, idx]);
  if (!point || path.locked) return null;
  const measure = (m: number) =>
    (unitSystem === "metric" ? m : metersToFeet(m)).toFixed(1);
  const unit = unitSystem === "metric" ? "m" : "ft";
  const actual = grip ? measure(grip.radius) : "";
  const requested = measure(point.turnRadius ?? 0) + " " + unit;
  const limited = grip?.turn?.clamped;
  const label = limited
    ? t("limitedRadius", { actual, requested })
    : t(grip?.turn ? "radiusLabel" : "autoRadius", {
        value: actual + " " + unit,
      });
  const navigate = (next: number) =>
    heightMode ? jump.current?.(next) : select(next);
  const picker = visits.length > 1 && (
    <div
      role="group"
      aria-label={tLine("passages")}
      className={
        showProfile
          ? "flex min-w-0 flex-1 items-center text-white"
          : "flex items-center gap-1 rounded-2xl bg-slate-950/90 p-1 text-white"
      }
    >
      <div className="flex min-w-0 flex-1 touch-pan-x gap-1 overflow-x-auto">
        {visits.map((i) => {
          const passage = passageAt(path, i);
          return (
            <Button
              variant="ghost"
              key={i}
              aria-pressed={i === idx}
              className="min-h-11 flex-1 gap-1.5 rounded-xl px-2 text-xs aria-pressed:bg-white aria-pressed:text-slate-950"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => navigate(i)}
            >
              {passage && (
                <>
                  <ArrowRight
                    aria-hidden
                    className="size-5"
                    style={{ transform: `rotate(${passage.angle}deg)` }}
                  />
                  <span className="sr-only">
                    {tLine("travel", {
                      from: passage.from,
                      to: passage.to,
                    })}
                  </span>
                </>
              )}
              <span className="grid min-w-0 text-left leading-tight">
                <span className="truncate">
                  {t("waypoint", { index: i + 1 })}
                </span>
                <span className="font-normal tabular-nums opacity-80">
                  {measure(path.points[i].z ?? 0)} {unit}
                </span>
              </span>
            </Button>
          );
        })}
      </div>
      {!editing && !showProfile && (
        <Button
          variant="ghost"
          size="icon"
          className="size-11 rounded-xl"
          aria-label={tLine("cancel")}
          onClick={() => useEditor.getState().setSelection([])}
        >
          <X />
        </Button>
      )}
    </div>
  );
  return (
    <>
      {!heightMode && grip && !grip.turn && (
        <FlowGrip
          mobile={mobile}
          path={path}
          idx={idx}
          anchor={anchor}
          pixelsPerMeter={pixelsPerMeter}
          bottomInset={mobile ? 88 + passageInset : 100}
        />
      )}
      {!heightMode && grip?.turn && (
        <WaypointGrip
          anchor={anchor}
          point={point}
          grip={grip}
          pixelsPerMeter={pixelsPerMeter}
          label={label}
          bottomInset={
            (mobile ? (keyboard ? keyboard + 76 : 88) : 100) +
            passageInset +
            (limited ? 50 : 0)
          }
          onFocusRadius={() =>
            mobile
              ? setEditing("turnRadius")
              : bar.current?.querySelector("input")?.focus()
          }
          handlers={drag(
            "turnRadius",
            (dx, dy) =>
              grip.radius +
              (dx * grip.x + dy * grip.y) / (pixelsPerMeter * grip.ratio)
          )}
        />
      )}
      <div
        ref={bar}
        data-waypoint-dock={mobile ? "" : undefined}
        className={
          "text-popover-foreground z-30 text-xs " +
          (mobile
            ? "fixed inset-x-3 mx-auto max-w-sm touch-none overscroll-none max-[360px]:inset-x-2"
            : "absolute bottom-8 left-1/2 -translate-x-1/2")
        }
        style={
          mobile
            ? {
                bottom:
                  keyboard > 0
                    ? keyboard + 6
                    : "calc(0.55rem + env(safe-area-inset-bottom))",
              }
            : undefined
        }
      >
        <div
          ref={panels}
          className={
            "absolute inset-x-0 bottom-full flex flex-col-reverse gap-1 " +
            (showProfile ? "" : "mb-1")
          }
        >
          {showProfile ? (
            <WaypointProfile
              path={path}
              idx={idx}
              measure={(z) => measure(z) + " " + unit}
              select={navigate}
              picker={picker}
              toggle={toggle}
            />
          ) : (
            picker
          )}
          {limited && !heightMode && (
            <div
              role="status"
              className="w-full rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-amber-950 dark:bg-amber-950 dark:text-amber-100"
            >
              {t("warning", { actual: actual + " " + unit, requested })}
            </div>
          )}
        </div>
        <div
          role="group"
          aria-label={t("label", { index: idx + 1 })}
          className={
            mobile
              ? `${dock.point} flex ${heightMode ? "flex-wrap" : ""} min-h-[3.875rem] items-center gap-1 p-1.5 text-white ${showProfile ? "rounded-b-[1.35rem] bg-[#101422]" : "rounded-[1.35rem] border border-white/10 bg-slate-950/86 shadow-[0_18px_36px_rgba(15,23,42,0.32)] backdrop-blur"}`
              : "bg-popover flex items-center justify-between gap-1 rounded-xl border px-2 py-1 shadow-lg md:gap-3"
          }
        >
          {!mobile && (
            <span className="w-24 truncate border-r pr-2 text-center font-medium">
              {t("waypoint", { index: idx + 1 })}
            </span>
          )}
          <ValueField
            key={idx}
            mobile={mobile}
            editing={editing}
            onEdit={setEditing}
            field="turnRadius"
            label={t("radius")}
            value={grip?.turn ? point.turnRadius : undefined}
            initial={point.turnRadius ?? grip?.radius ?? 0}
            disabledReason={
              grip ? undefined : t(endpoint ? "endpoint" : "straight")
            }
            drag={drag}
            apply={(turnRadius) =>
              useEditor
                .getState()
                .updatePolylinePoint(path.id, idx, { turnRadius })
            }
          />
          {!mobile && <div className="h-5 border-l" />}
          <ValueField
            mobile={mobile}
            editing={editing}
            onEdit={setEditing}
            navigation={
              heightMode
                ? {
                    idx,
                    count: path.points.length,
                    closed: !!path.closed,
                    select,
                    jump,
                    toggle,
                    profileOpen: showProfile,
                  }
                : undefined
            }
            field="z"
            label={t("heightLabel")}
            value={point.z ?? 0}
            initial={point.z ?? 0}
            drag={drag}
            apply={(z) =>
              useEditor.getState().updatePolylinePoint(path.id, idx, { z })
            }
          />
          {!mobile && <div className="h-5 border-l" />}
          {(!mobile || !editing) && (
            <Button
              size="icon"
              variant="ghost"
              className={
                mobile
                  ? "order-first size-11 shrink-0 rounded-2xl text-red-300 hover:bg-white/10 hover:text-red-200"
                  : "text-destructive size-10 shrink-0"
              }
              aria-label={t("delete")}
              disabled={path.points.length <= 2}
              onClick={() =>
                useEditor.getState().removePolylinePoint(path.id, idx)
              }
            >
              <Trash2 />
            </Button>
          )}
          {!editing && !showProfile && toggle}
          {mobile && !editing && onInspect && (
            <Button
              size="icon"
              variant="ghost"
              className="size-11 shrink-0 rounded-2xl hover:bg-white/10 hover:text-white"
              aria-label={inspector("nav.inspect")}
              onClick={onInspect}
            >
              <ListOrdered />
            </Button>
          )}
          {mobile && (
            <Button
              size="icon"
              className="size-11 shrink-0 rounded-2xl bg-white text-slate-950 hover:bg-slate-100"
              aria-label={done("done")}
              onClick={() => useEditor.getState().setSelection([])}
            >
              <Check />
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
