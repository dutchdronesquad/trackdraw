import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useCancelOnPinch } from "@/components/canvas/editor/WaypointTouchValue";
import type {
  RaceLineProfile,
  routeVisits,
} from "@/lib/track/race-line-profile";
import type { Shape } from "@/lib/types";
import { tick, useWidth } from "./use-width";

type Visit = ReturnType<typeof routeVisits>[number];

const SNAP_METRES = 0.16;
const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface HeightProfileProps {
  label: string;
  valueText: string;
  profile: RaceLineProfile;
  visits: Visit[];
  index: number;
  compact: boolean;
  disabled: boolean;
  /** Heights of the openings at this waypoint. */
  openings: number[];
  onSelect: (index: number) => void;
  onEdit: () => void;
  onLive: (height: number) => void;
  onCommit: (height: number) => void;
  onCancel: () => void;
}

/**
 * The course seen from the side. Swipe sideways to travel along the lap,
 * drag the active waypoint up or down to set its height.
 */
export function HeightProfile({
  label,
  valueText,
  profile,
  visits,
  index,
  compact,
  disabled,
  openings,
  onSelect,
  onEdit,
  onLive,
  onCommit,
  onCancel,
}: HeightProfileProps) {
  const gradient = useId();
  const [ref, width] = useWidth(compact ? 280 : 390);
  const height = compact ? 76 : 88;
  const step = compact ? 46 : 54;
  const { count, closed } = profile;
  const wrap = (u: number) => ((u % count) + count) % count;
  const limit = (u: number) =>
    closed ? u : Math.max(0, Math.min(count - 1, u));

  // Position along the lap in waypoints. It keeps counting past the last
  // waypoint of a closed line, so a swipe never jumps back to the start.
  const [position, setPosition] = useState(index);
  const at = useRef(index);
  const frame = useRef(0);
  const sent = useRef(index);
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    axis: "x" | "y" | null;
    from: number;
    z: number;
    value: number;
    scale: number;
    lastX: number;
    lastTime: number;
    speed: number;
  } | null>(null);
  const [scale, setScale] = useState<number | null>(null);
  const top = scale ?? Math.max(5.6, profile.max + 0.8);
  const y = (z: number) => height - 24 - ((height - 40) * z) / top;

  const move = useCallback((next: number) => {
    at.current = next;
    setPosition(next);
  }, []);
  const travel = (next: number) => {
    move(next);
    const nearest = wrap(Math.round(next));
    if (nearest === sent.current) return;
    sent.current = nearest;
    tick();
    onSelect(nearest);
  };
  const glide = useCallback(
    (to: number, duration: number, each: (next: number) => void) => {
      cancelAnimationFrame(frame.current);
      const from = at.current;
      if (reducedMotion() || Math.abs(to - from) < 0.01) {
        each(to);
        return;
      }
      const start = performance.now();
      const run = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        each(from + (to - from) * (1 - (1 - progress) ** 3));
        if (progress < 1) frame.current = requestAnimationFrame(run);
      };
      frame.current = requestAnimationFrame(run);
    },
    []
  );
  // Chosen somewhere else: take the shortest way round to that waypoint.
  useEffect(() => {
    if (sent.current === index) return;
    sent.current = index;
    const target = closed
      ? index + Math.round((at.current - index) / count) * count
      : index;
    glide(
      target,
      Math.min(420, 180 + Math.abs(target - at.current) * 40),
      move
    );
  }, [index, closed, count, glide, move]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const finish = (event: PointerEvent | null) => {
    const active = drag.current;
    if (!active || (event && event.pointerId !== active.pointer)) return;
    drag.current = null;
    setScale(null);
    const released = event?.type === "pointerup";
    if (active.axis === "y") {
      if (released) onCommit(active.value);
      else onCancel();
      return;
    }
    if (active.axis === "x") {
      const coast =
        event && event.timeStamp - active.lastTime < 80
          ? (active.speed * 190) / step
          : 0;
      const target = Math.round(limit(at.current - coast));
      glide(
        target,
        Math.min(700, 200 + Math.abs(target - at.current) * 90),
        travel
      );
      return;
    }
    if (!released) return;
    const box = event.currentTarget.getBoundingClientRect();
    const tapped = Math.round(
      at.current + (event.clientX - box.left - box.width / 2) / step
    );
    if (limit(tapped) !== tapped) return;
    if (wrap(tapped) === index) onEdit();
    else onSelect(wrap(tapped));
  };
  useCancelOnPinch(() => finish(null));

  const x = (u: number) => width / 2 + (u - position) * step;
  const first = Math.floor(position - width / 2 / step) - 1;
  const last = Math.ceil(position + width / 2 / step) + 1;
  const selected = Math.round(position);
  const line: [number, number][] = [];
  const obstacles = [];
  const dots = [];
  for (let u = first; u <= last; u++) {
    if (!closed && (u < 0 || u >= count)) continue;
    const i = wrap(u);
    const handle = profile.handles[i];
    const on = u === selected;
    line.push([x(u), y(handle.z)]);
    const next = closed ? wrap(u + 1) : u + 1;
    if (next < count) {
      const end = next > i ? profile.handles[next].d : profile.length;
      for (const sample of profile.samples) {
        if (sample.d <= handle.d || sample.d >= end) continue;
        const part = (sample.d - handle.d) / (end - handle.d);
        line.push([x(u + part), y(sample.z)]);
      }
    }
    const visit = visits.find((v) => v.index === i);
    if (visit)
      obstacles.push(
        <Silhouette key={u} shape={visit.shape} x={x(u)} y={y} active={on} />
      );
    dots.push(
      <g key={u}>
        <circle
          cx={x(u)}
          cy={y(handle.z)}
          r={on ? 9.5 : 3.6}
          strokeWidth={on ? 3 : 2}
          className={
            on
              ? "fill-brand-primary stroke-card"
              : "fill-card stroke-brand-primary"
          }
        />
        {on && !disabled && (
          <path
            d={`M${x(u) - 4} ${y(handle.z) - 14.5}l4-4 4 4${
              handle.z > 0.6 ? `M${x(u) - 4} ${y(handle.z) + 14.5}l4 4 4-4` : ""
            }`}
            className="stroke-brand-primary"
            fill="none"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        <text
          x={x(u)}
          y={height - 6}
          textAnchor="middle"
          className={
            on
              ? "fill-brand-primary-text text-xs font-bold tabular-nums"
              : "fill-muted-foreground text-[11px] tabular-nums"
          }
        >
          {i + 1}
        </text>
      </g>
    );
  }
  const points = line
    .map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`)
    .join(" ");

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={profile.handles[index]?.z ?? 0}
      aria-valuetext={valueText}
      style={{ height }}
      className="focus-visible:ring-ring relative w-full cursor-grab touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset"
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary || drag.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        cancelAnimationFrame(frame.current);
        const z = profile.handles[index]?.z ?? 0;
        drag.current = {
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          axis: null,
          from: at.current,
          z,
          value: z,
          scale: top,
          lastX: event.clientX,
          lastTime: event.timeStamp,
          speed: 0,
        };
      }}
      onPointerMove={(event) => {
        const active = drag.current;
        if (!active || active.pointer !== event.pointerId) return;
        const dx = event.clientX - active.x,
          dy = event.clientY - active.y;
        if (!active.axis) {
          if (Math.hypot(dx, dy) < 6) return;
          active.axis = !disabled && Math.abs(dy) > Math.abs(dx) ? "y" : "x";
          active.x = event.clientX;
          active.y = event.clientY;
          if (active.axis === "y") {
            move(Math.round(at.current));
            setScale(active.scale);
          }
          return;
        }
        if (active.axis === "x") {
          const elapsed = Math.max(1, event.timeStamp - active.lastTime);
          active.speed =
            0.6 * active.speed +
            (0.4 * (event.clientX - active.lastX)) / elapsed;
          active.lastX = event.clientX;
          active.lastTime = event.timeStamp;
          travel(limit(active.from - dx / step));
          return;
        }
        // Half speed, so a thumb can set tenths of a metre.
        const raw = Math.max(
          0,
          active.z - (dy * active.scale * 0.5) / (height - 40)
        );
        const opening = openings.find((o) => Math.abs(o - raw) < SNAP_METRES);
        const next = opening ?? Math.round(raw * 10) / 10;
        if (next === active.value) return;
        if (opening !== undefined) tick();
        active.value = next;
        onLive(next);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onKeyDown={(event) => {
        const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        const lift = { ArrowUp: 0.1, ArrowDown: -0.1 }[event.key];
        if (side) {
          const next = limit(index + side);
          onSelect(wrap(next));
        } else if (lift && !disabled) {
          onCommit(Math.max(0, (profile.handles[index]?.z ?? 0) + lift));
        } else if (event.key === "Enter") onEdit();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <svg width={width} height={height} aria-hidden>
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--brand-primary)" stopOpacity={0.24} />
            <stop
              offset="1"
              stopColor="var(--brand-primary)"
              stopOpacity={0.02}
            />
          </linearGradient>
        </defs>
        <line x1={0} x2={width} y1={y(0)} y2={y(0)} className="stroke-border" />
        {obstacles}
        {line.length > 1 && (
          <>
            <polygon
              points={`${line[0][0]},${y(0)} ${points} ${line.at(-1)![0]},${y(0)}`}
              fill={`url(#${gradient})`}
            />
            <polyline
              points={points}
              className="stroke-brand-primary"
              fill="none"
              strokeWidth={2.6}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        )}
        {dots}
      </svg>
    </div>
  );
}

/** Obstacle seen from the side, so a height reads as "through the top opening". */
function Silhouette({
  shape,
  x,
  y,
  active,
}: {
  shape: Shape;
  x: number;
  y: (z: number) => number;
  active: boolean;
}) {
  const wide = shape.kind === "ladder" || shape.kind === "tower" ? 16 : 13;
  const left = x - wide,
    right = x + wide;
  let path = "";
  if (shape.kind === "ladder" || shape.kind === "tower") {
    const base = shape.elevation ?? 0;
    const openings = Math.max(
      1,
      Math.round(shape.kind === "ladder" ? shape.rungs : (shape.levels ?? 1))
    );
    const total =
      shape.kind === "ladder" ? shape.height : shape.height * openings;
    path = `M${left} ${y(0)}V${y(base + total)}H${right}V${y(0)}`;
    for (let i = base > 0.1 ? 0 : 1; i < openings; i++)
      path += `M${left} ${y(base + (i * total) / openings)}H${right}`;
  } else if (shape.kind === "gate" || shape.kind === "tunnel") {
    const base = shape.kind === "gate" ? (shape.elevation ?? 0) : 0;
    path = `M${left} ${y(0)}V${y(base + shape.height)}H${right}V${y(0)}`;
  } else if (shape.kind === "divegate") {
    const h = y(shape.elevation ?? 3);
    path = `M${left} ${y(0)}V${h - 4}M${right} ${y(0)}V${h + 3}M${left} ${h - 4}L${right} ${h + 3}`;
  } else if (shape.kind === "flag") {
    const h = y(Math.min(shape.poleHeight ?? 3, 4));
    path = `M${x + 9} ${y(0)}V${h}c8 1 9 6 7 ${(y(0) - h) * 0.6}h-7`;
  } else if (shape.kind === "barrier") {
    path = `M${left} ${y(0)}V${y(shape.height)}H${right}V${y(0)}`;
  }
  if (!path) return null;
  return (
    <path
      d={path}
      fill="none"
      className={active ? "stroke-brand-primary" : "stroke-foreground"}
      strokeOpacity={active ? 0.75 : 0.28}
      strokeWidth={2.2}
      strokeLinejoin="round"
    />
  );
}
