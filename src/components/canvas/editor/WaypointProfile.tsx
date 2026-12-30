import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/store/editor";
import { getRaceLineProfile, routeVisits } from "@/lib/track/race-line-profile";
import type { PolylineShape } from "@/lib/types";

export function WaypointProfile({
  path,
  idx,
  measure,
  select,
  picker,
  toggle,
}: {
  picker: React.ReactNode;
  toggle: React.ReactNode;
  path: PolylineShape;
  idx: number;
  measure: (z: number) => string;
  select: (index: number) => void;
}) {
  const chart = useTranslations("inspector.elevationChart");
  const point = useTranslations("editor.raceLinePoint");
  const t = useTranslations("inspector.polyline");
  const design = useEditor((s) => s.track.design);
  const profile = useMemo(
    () => getRaceLineProfile(design, path),
    [design, path]
  );
  const visits = useMemo(() => routeVisits(profile), [profile]);
  const { handles, count, closed, samples, max } = profile;
  if (!handles[idx]) return null;
  const size = Math.min(5, count);
  const start = closed
    ? idx - Math.floor(size / 2)
    : Math.max(0, Math.min(idx - 2, count - size));
  const indices = Array.from(
    { length: size },
    (_, i) => (start + i + count) % count
  );
  const active = visits.find((v) => v.index === idx);
  const y = (z: number) => 36 - (30 * z) / Math.max(1, max);
  // Give each waypoint a full touch target. Preserve the sampled elevation
  // between successive handles, including the final leg through the finish.
  const markers: { number: number; x: number; y: number }[] = [];
  const line = [`0.5,${y(handles[indices[0]].z)}`];
  for (let i = 1; i < size; i++) {
    const a = handles[indices[i - 1]];
    const b =
      indices[i] === 0 ? samples[samples.length - 1] : handles[indices[i]];
    for (const visit of visits) {
      if (visit.index < 0 && visit.d > a.d && visit.d < b.d)
        markers.push({
          number: visit.number,
          x: i - 0.5 + (visit.d - a.d) / (b.d - a.d),
          y: y(visit.z),
        });
    }
    for (
      let j = samples.indexOf(a) + 1;
      j < samples.length && samples[j].d < b.d;
      j++
    ) {
      const p = samples[j];
      line.push(`${i - 0.5 + (p.d - a.d) / (b.d - a.d)},${y(p.z)}`);
    }
    line.push(`${i + 0.5},${y(b.z)}`);
  }
  return (
    <div
      role="group"
      aria-label={chart("chartAriaLabel")}
      className="rounded-t-[1.35rem] bg-[#101422] px-2 pt-1.5 text-white"
    >
      <div className="flex h-11 items-center gap-1">
        {picker}
        <div
          role="status"
          className={
            picker
              ? "sr-only"
              : "flex min-w-0 flex-1 items-center justify-between gap-2 px-2 text-xs tabular-nums"
          }
        >
          <span className="truncate">
            {point("waypoint", { index: idx + 1 })} ·{" "}
            <strong>{measure(handles[idx].z)}</strong>
          </span>
          {active && (
            <span className="truncate text-sky-200">
              {" · "}#{active.number}{" "}
              {active.total > 1 &&
                t("visit", { current: active.current, total: active.total })}
            </span>
          )}
        </div>
        {toggle}
      </div>
      <div className="relative mt-1 flex h-[60px]">
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-10 w-full"
          viewBox={`0 0 ${size} 40`}
          preserveAspectRatio="none"
        >
          <polygon
            points={`0.5,40 ${line.join(" ")} ${size - 0.5},40`}
            fill="#38bdf8"
            opacity=".14"
          />
          <polyline
            points={line.join(" ")}
            stroke="#7dd3fc"
            fill="none"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        </svg>
        {markers.map((marker) => (
          <span
            key={marker.number + "-" + marker.x}
            aria-hidden
            className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-sky-200"
            style={{ left: (marker.x / size) * 100 + "%", top: marker.y }}
          />
        ))}
        {indices.map((i) => {
          const visit = visits.find((v) => v.index === i);
          const height = measure(handles[i].z);
          return (
            <Button
              key={i}
              variant="ghost"
              aria-pressed={i === idx}
              aria-label={[
                chart("waypointMarkerAria", { index: i + 1 }),
                height,
                visit && "#" + visit.number,
              ]
                .filter(Boolean)
                .join(", ")}
              className="relative h-full min-w-0 flex-1 items-end rounded-xl p-0 pb-0.5 text-[11px] text-slate-300 hover:bg-white/10 hover:text-white aria-pressed:bg-sky-300/10 aria-pressed:text-white"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => select(i)}
            >
              <span
                style={{ top: y(handles[i].z) }}
                className={
                  "absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white " +
                  (i === idx ? "size-3 bg-blue-500" : "size-2 bg-slate-900")
                }
              />
              <span>
                {i + 1}
                {visit && (
                  <span className="ml-1 text-sky-200">#{visit.number}</span>
                )}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
