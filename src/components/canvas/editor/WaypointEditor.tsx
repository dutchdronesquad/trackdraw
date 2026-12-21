import { AttachPassage, PassageControls } from "./PassageControls";
import { WaypointTouchValue, useCancelOnPinch } from "./WaypointTouchValue";
import { fitRaceLine } from "@/lib/track/flow-fit";
import { FlowGrip } from "./FlowGrip";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useTranslations } from "use-intl";
import { MoveHorizontal, Trash2 } from "lucide-react";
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
  path: PolylineShape;
  idx: number;
  mobile: boolean;
  pixelsPerMeter: number;
  anchor: { x: number; y: number; width: number; height: number };
  panBy: (dy: number) => void;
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
  useCancelOnPinch(() => {
    if (session.current) finish(session.current.pointer, false);
  });
  return (
    field: WaypointField,
    project: (dx: number, dy: number) => number
  ) => ({
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (
        e.button !== 0 ||
        session.current ||
        (e.pointerType === "touch" && !e.isPrimary)
      )
        return;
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
  field,
  label,
  value,
  initial,
  disabledReason,
  drag,
  apply,
}: {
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
  const [tip, setTip] = useState(false);
  const imperial = unitSystem === "imperial";
  const text =
    value === undefined
      ? t("auto")
      : (imperial ? metersToFeet(value) : value).toFixed(1);
  const reason = disabledReason;
  const cancel = useRef(false);
  return (
    <div className="relative flex min-w-0 items-center gap-1">
      <div
        className={
          reason
            ? "pointer-events-none flex items-center gap-1 opacity-40"
            : "flex items-center gap-1"
        }
      >
        <span
          data-waypoint-value={field}
          {...(!reason ? drag(field, (dx) => initial + dx / 40) : {})}
          className="flex h-10 cursor-ew-resize touch-none items-center gap-1 font-medium select-none"
        >
          <MoveHorizontal className="text-muted-foreground size-3.5" />
          {label}
        </span>
        <Input
          aria-label={label}
          type="text"
          inputMode="decimal"
          disabled={!!reason}
          className="bg-muted h-9 w-[3.4rem] px-0.5 text-center text-base tabular-nums md:text-sm"
          value={draft ?? text}
          onFocus={(e) => {
            cancel.current = false;
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              cancel.current = e.key === "Escape";
              e.currentTarget.blur();
            }
          }}
          onBlur={() => {
            if (draft !== null && !cancel.current) {
              const next = parseWaypointValue(field, draft, unitSystem);
              if (next !== null && next !== value) apply(next);
            }
            setDraft(null);
          }}
        />
        <span className="text-muted-foreground w-3">
          {value !== undefined && (imperial ? "ft" : "m")}
        </span>
      </div>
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
  );
}

export function WaypointEditor({
  path,
  idx,
  mobile,
  anchor,
  pixelsPerMeter,
  panBy,
}: Props) {
  const t = useTranslations("editor.raceLinePoint");
  const { unitSystem } = useMeasurementUnitSystem();
  const point = path.points[idx];
  const live = useEditor((s) => mobile && !!s.ui.liveShapePatches[path.id]);
  const grip = useMemo(() => waypointGrip(path, idx), [path, idx]);
  const drag = useWaypointDrag(path, idx);
  const bar = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = useState(0);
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
  useLayoutEffect(() => {
    if (!keyboard || !bar.current) return;
    const bounds = bar.current.getBoundingClientRect();
    const y =
      (bar.current.parentElement?.getBoundingClientRect().top ?? 0) + anchor.y;
    const top = (window.visualViewport?.offsetTop ?? 0) + 56;
    const dy = Math.max(top, Math.min(bounds.top - 125, y)) - y;
    if (Math.abs(dy) > 1) panBy(dy);
  }, [keyboard, anchor.y, panBy]);
  if (!point || path.locked) return null;
  if (point.passage)
    return (
      <div
        className={
          "bg-popover text-popover-foreground pointer-events-auto z-30 rounded-xl border shadow-lg " +
          (mobile
            ? "fixed inset-x-2"
            : "absolute bottom-8 left-1/2 w-max max-w-full -translate-x-1/2")
        }
        style={
          mobile
            ? { bottom: "calc(5.15rem + env(safe-area-inset-bottom))" }
            : undefined
        }
      >
        <PassageControls path={path} idx={idx} />
      </div>
    );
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
  return (
    <>
      {mobile && (
        <WaypointTouchValue
          active={live}
          position={`X ${measure(point.x)}  Y ${measure(point.y)}  Z ${measure(point.z ?? 0)} ${unit}`}
          height={`${t("heightLabel")} ${measure(point.z ?? 0)} ${unit}`}
          radius={grip ? label : t("auto")}
        />
      )}
      {grip && !grip.turn && (
        <FlowGrip
          path={path}
          idx={idx}
          anchor={anchor}
          pixelsPerMeter={pixelsPerMeter}
          bottomInset={mobile ? 158 : 100}
        />
      )}
      {grip?.turn && (
        <WaypointGrip
          anchor={anchor}
          point={point}
          grip={grip}
          pixelsPerMeter={pixelsPerMeter}
          label={label}
          mobile={mobile}
          hideLabel={live}
          bottomInset={
            (mobile ? (keyboard ? keyboard + 64 : 158) : 100) +
            (limited ? 50 : 0)
          }
          onFocusRadius={() => bar.current?.querySelector("input")?.focus()}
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
        className={
          "text-popover-foreground pointer-events-auto z-30 text-xs " +
          (mobile
            ? "fixed inset-x-2"
            : "absolute bottom-8 left-1/2 -translate-x-1/2")
        }
        style={
          mobile
            ? {
                bottom:
                  keyboard > 0
                    ? keyboard + 6
                    : "calc(5.15rem + env(safe-area-inset-bottom))",
              }
            : undefined
        }
      >
        {!live && (
          <div className="absolute bottom-full mb-1 flex w-full justify-center">
            <AttachPassage path={path} idx={idx} />
          </div>
        )}
        {limited && (
          <div
            role="status"
            className="absolute bottom-full mb-1 w-full rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-amber-950 dark:bg-amber-950 dark:text-amber-100"
          >
            {t("warning", { actual: actual + " " + unit, requested })}
          </div>
        )}
        <div
          role="group"
          aria-label={t("label", { index: idx + 1 })}
          className="bg-popover flex items-center justify-between gap-1 rounded-xl border px-2 py-1 shadow-lg md:gap-3"
        >
          {!mobile && (
            <span className="w-24 truncate border-r pr-2 text-center font-medium">
              {t("waypoint", { index: idx + 1 })}
            </span>
          )}
          <ValueField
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
          <div className="h-5 border-l" />
          <ValueField
            field="z"
            label={t("heightLabel")}
            value={point.z ?? 0}
            initial={point.z ?? 0}
            drag={drag}
            apply={(z) =>
              useEditor.getState().updatePolylinePoint(path.id, idx, { z })
            }
          />
          <div className="h-5 border-l" />
          <Button
            size="icon"
            variant="ghost"
            className="text-destructive size-10 shrink-0"
            aria-label={t("delete")}
            disabled={path.points.length <= 2}
            onClick={() =>
              useEditor.getState().removePolylinePoint(path.id, idx)
            }
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </>
  );
}
