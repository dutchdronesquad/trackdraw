import { snapOpeningHeight } from "@/lib/track/race-line-points";
import { useEffect, useId, useMemo, useRef } from "react";
import { useTranslations } from "use-intl";
import { useEditor } from "@/store/editor";
import { raceLineHeightColor } from "@/lib/track/race-line-color";
import type { RaceLineProfile } from "@/lib/track/race-line-profile";
import type { PolylineShape } from "@/lib/types";

type Props = {
  shape: PolylineShape;
  profile: RaceLineProfile;
  selected: number;
  measure: (value: number) => string;
  onSelect: (idx: number) => void;
  onHover: (idx: number | null) => void;
  onChange: (idx: number, z: number) => void;
};
type Drag = {
  pointer: number;
  idx: number;
  y: number;
  start: number;
  value: number;
  scale: number;
};
export function ProfileChart({
  shape,
  profile,
  selected,
  measure,
  onSelect,
  onHover,
  onChange,
}: Props) {
  const t = useTranslations("inspector.polyline");
  const id = useId();
  const drag = useRef<Drag | null>(null);
  const preview = useEditor((state) => state.setLiveShapePatch);
  const clear = useEditor((state) => state.clearLiveShapePatch);
  useEffect(
    () => () => {
      if (drag.current) {
        clear(shape.id);
        drag.current = null;
      }
    },
    [clear, shape.id]
  );
  const { min, max, length, handles, samples, passages } = profile;
  const color = (z: number) => raceLineHeightColor(z, min, max);
  const top = Math.max(2, Math.ceil(max + 0.2));
  const x = (d: number) => (100 * d) / (length || 1);
  const y = (z: number) => 90 - (80 * z) / top;
  // Moving the selection only changes the active handle. Reuse the plotted line.
  const line = useMemo(
    () =>
      samples
        .map(
          ({ d, z }) => (100 * d) / (length || 1) + "," + (90 - (80 * z) / top)
        )
        .join(" "),
    [samples, length, top]
  );
  // Keep the passage ticks, but omit overlapping numbers on crowded profiles.
  const crowded = useMemo(
    () =>
      passages.some(
        ({ d }, i) => i > 0 && d - passages[i - 1].d < length * 0.08
      ),
    [length, passages]
  );
  function finish(pointer: number, commit: boolean) {
    const active = drag.current;
    if (!active || active.pointer !== pointer) return;
    drag.current = null;
    clear(shape.id);
    if (commit && !shape.locked && active.start !== active.value)
      onChange(active.idx, active.value);
  }
  return (
    <>
      <div className="flex items-center justify-between gap-1">
        <h4 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          {t("elevation")}
        </h4>
        <div className="flex items-center gap-1 font-mono text-[11px]">
          {measure(min)}
          <span
            className="h-1 w-12 rounded"
            style={{
              background: `linear-gradient(to right,${color(min)},${color((min + max) / 2)},${color(max)})`,
            }}
          />
          {measure(max)}
        </div>
      </div>
      <div className="relative mt-2 mr-3 ml-8 h-[114px]">
        {[0, top / 2, top].map((z) => (
          <div
            key={z}
            style={{ top: y(z) }}
            className="border-border/60 absolute inset-x-0 border-t"
          >
            <span className="text-muted-foreground absolute right-full mr-2 -translate-y-1/2 text-[10px] whitespace-nowrap">
              {measure(z)}
            </span>
          </div>
        ))}
        <svg
          aria-hidden
          className="absolute inset-0 h-full w-full overflow-visible"
          viewBox="0 0 100 114"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient
              id={id}
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
              y1={y(min)}
              y2={y(max === min ? min + 1 : max)}
            >
              {[min, (min + max) / 2, max].map((z, i) => (
                <stop key={i} offset={i / 2} stopColor={color(z)} />
              ))}
            </linearGradient>
          </defs>
          <polygon
            points={`0,90 ${line} 100,90`}
            fill={`url(#${id})`}
            opacity=".15"
          />
          <polyline
            points={line}
            fill="none"
            stroke={`url(#${id})`}
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
          />
        </svg>
        {passages.map(({ number, d }, i) => (
          <div
            key={i}
            className="border-muted-foreground/50 pointer-events-none absolute top-2 bottom-3 border-l border-dashed"
            style={{ left: x(d) + "%" }}
          >
            {!crowded && (
              <span className="bg-foreground text-background absolute bottom-0 grid size-4 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full text-[10px]">
                {number}
              </span>
            )}
          </div>
        ))}
        {handles.map(({ d, z }, idx) => (
          <button
            type="button"
            key={idx}
            data-vaul-no-drag=""
            disabled={shape.locked}
            aria-label={t("height", { index: idx + 1 }) + " " + measure(z)}
            title={measure(z)}
            className="absolute grid size-6 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full enabled:cursor-ns-resize"
            style={{ left: x(d) + "%", top: y(z) }}
            onPointerEnter={() => onHover(idx)}
            onPointerLeave={() => onHover(null)}
            onPointerDown={(e) => {
              if (e.button !== 0 || drag.current || shape.locked) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                pointer: e.pointerId,
                idx,
                y: e.clientY,
                start: z,
                value: z,
                scale: top / 80,
              };
              onSelect(idx);
            }}
            onPointerMove={(e) => {
              const active = drag.current;
              if (!active || e.pointerId !== active.pointer) return;
              const raw = Math.max(
                0,
                Math.round(
                  (active.start + (active.y - e.clientY) * active.scale) * 10
                ) / 10
              );
              const snap = snapOpeningHeight(
                { ...shape.points[idx], z: raw },
                Object.values(useEditor.getState().track.design.shapeById)
              );
              const value = snap?.z ?? raw;
              if (active.value === value || active.idx !== idx) return;
              active.value = value;
              preview(shape.id, {
                kind: "polyline",
                points: shape.points.map((p, i) =>
                  i === idx ? { ...p, z: value } : p
                ),
              });
            }}
            onPointerUp={(e) => finish(e.pointerId, true)}
            onLostPointerCapture={(e) => finish(e.pointerId, false)}
            onPointerCancel={(e) => finish(e.pointerId, false)}
            onClick={() => onSelect(idx)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && drag.current) {
                e.stopPropagation();
                finish(drag.current.pointer, false);
                return;
              }
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                onSelect(idx);
                onChange(
                  idx,
                  Math.max(
                    0,
                    Math.round(z * 10 + (e.key === "ArrowUp" ? 1 : -1)) / 10
                  )
                );
              }
            }}
          >
            <span
              className={
                selected === idx
                  ? "size-3 rounded-full border-2 bg-white"
                  : "size-2 rounded-full border-2 bg-white"
              }
              style={{ borderColor: color(z) }}
            />
          </button>
        ))}
      </div>
    </>
  );
}
