import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useCancelOnPinch } from "@/components/canvas/editor/WaypointTouchValue";
import { tick, useWidth } from "./use-width";

interface ValueRulerProps {
  label: string;
  valueText: string;
  value: number;
  /** Value between two ticks and the distance between them in pixels. */
  unit: number;
  spacing: number;
  /** Every nth tick is long and carries a label. */
  major: number;
  min?: number;
  format: (value: number) => string;
  /** Pulls a dragged value onto a nearby useful one. */
  snap?: (value: number) => number;
  onLive: (value: number) => void;
  onCommit: (value: number) => void;
  onCancel: () => void;
}

/** One ruler for every value: drag it sideways under the fixed pointer. */
export function ValueRuler({
  label,
  valueText,
  value,
  unit,
  spacing,
  major,
  min,
  format,
  snap,
  onLive,
  onCommit,
  onCancel,
}: ValueRulerProps) {
  const [ref, width] = useWidth(280);
  const drag = useRef<{
    pointer: number;
    x: number;
    from: number;
    value: number;
    moved: boolean;
  } | null>(null);
  const limit = (next: number) =>
    min === undefined ? next : Math.max(min, next);
  const finish = (commit: boolean) => {
    const active = drag.current;
    drag.current = null;
    if (!active?.moved) return;
    if (commit) onCommit(active.value);
    else onCancel();
  };
  useCancelOnPinch(() => finish(false));

  const centre = width / 2;
  const first = Math.round(value / unit);
  const count = Math.ceil(centre / spacing) + 1;
  const ticks = [];
  for (let i = first - count; i <= first + count; i++) {
    if (min !== undefined && i * unit < min - 1e-9) continue;
    const x = centre + (i - value / unit) * spacing;
    const long = i % major === 0;
    ticks.push(
      <g key={i}>
        <line
          x1={x}
          x2={x}
          y1={long ? 12 : i % 5 === 0 ? 20 : 25}
          y2={36}
          className="stroke-foreground"
          strokeOpacity={long ? 0.7 : 0.28}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        {long && (
          <text
            x={x}
            y={54}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px] tabular-nums"
          >
            {format(i * unit)}
          </text>
        )}
      </g>
    );
  }

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={Number(value.toFixed(2))}
      aria-valuetext={valueText}
      className="focus-visible:ring-ring h-16 min-w-0 flex-1 cursor-ew-resize touch-none overflow-hidden rounded-[10px] [mask-image:linear-gradient(90deg,transparent,#000_16%,#000_84%,transparent)] outline-none select-none focus-visible:ring-2"
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || !event.isPrimary || drag.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          pointer: event.pointerId,
          x: event.clientX,
          from: value,
          value,
          moved: false,
        };
      }}
      onPointerMove={(event) => {
        const active = drag.current;
        if (!active || active.pointer !== event.pointerId) return;
        const distance = event.clientX - active.x;
        if (!active.moved && Math.abs(distance) < 3) return;
        active.moved = true;
        const raw = active.from - (distance / spacing) * unit;
        const snapped = snap?.(raw) ?? raw;
        const next = limit(Math.round(snapped / unit) * unit);
        if (next === active.value) return;
        if (snapped !== raw) tick();
        active.value = next;
        onLive(next);
      }}
      onPointerUp={(event) => {
        if (drag.current?.pointer === event.pointerId) finish(true);
      }}
      onPointerCancel={(event) => {
        if (drag.current?.pointer === event.pointerId) finish(false);
      }}
      onKeyDown={(event: KeyboardEvent) => {
        const step = {
          ArrowLeft: -1,
          ArrowDown: -1,
          ArrowRight: 1,
          ArrowUp: 1,
        }[event.key];
        if (!step) return;
        event.preventDefault();
        event.stopPropagation();
        onCommit(limit(value + step * unit * (event.shiftKey ? major : 1)));
      }}
    >
      <svg width={width} height={64} aria-hidden>
        {ticks}
        <line
          x1={centre}
          x2={centre}
          y1={4}
          y2={38}
          className="stroke-brand-primary"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
