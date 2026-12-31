import type {
  RaceLineProfile,
  routeVisits,
} from "@/lib/track/race-line-profile";
import { useWidth } from "./use-width";

/** The whole lap at a glance, shown until a waypoint is chosen. */
export function LapStrip({
  label,
  profile,
  visits,
  warnings,
  onSelect,
}: {
  label: string;
  profile: RaceLineProfile;
  visits: ReturnType<typeof routeVisits>;
  warnings: ReadonlySet<number>;
  onSelect: (index: number) => void;
}) {
  const [ref, width] = useWidth(358);
  const top = Math.max(5.6, profile.max + 0.8);
  const x = (d: number) => (profile.length ? (d / profile.length) * width : 0);
  const y = (z: number) => 46 - (38 * z) / top;
  const points = profile.samples
    .map((s) => `${x(s.d).toFixed(1)},${y(s.z).toFixed(1)}`)
    .join(" ");
  // Leave out numbers that would run into the previous one.
  const numbers: typeof visits = [];
  for (const visit of visits) {
    const previous = numbers.at(-1);
    if (!previous || x(visit.d) - x(previous.d) >= 17) numbers.push(visit);
  }
  return (
    <div className="dock-side:px-3 px-4">
      <button
        ref={ref}
        type="button"
        aria-label={label}
        className="focus-visible:ring-ring block h-17.5 w-full cursor-pointer touch-manipulation rounded-md outline-none focus-visible:ring-2"
        onClick={(event) => {
          // A key press has no position, so it starts at the first waypoint.
          const box = event.currentTarget.getBoundingClientRect();
          const distance = event.detail
            ? ((event.clientX - box.left) / box.width) * profile.length
            : 0;
          let nearest = 0;
          profile.handles.forEach((handle, i) => {
            if (
              Math.abs(handle.d - distance) <
              Math.abs(profile.handles[nearest].d - distance)
            )
              nearest = i;
          });
          onSelect(nearest);
        }}
      >
        <svg width={width} height={66} className="overflow-visible" aria-hidden>
          <line x1={0} x2={width} y1={46} y2={46} className="stroke-border" />
          <polygon
            points={`0,46 ${points} ${width},46`}
            className="fill-brand-primary/12"
          />
          <polyline
            points={points}
            fill="none"
            className="stroke-brand-primary"
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          {profile.handles.map((handle, i) => (
            <circle
              key={i}
              cx={x(handle.d)}
              cy={y(handle.z)}
              r={warnings.has(i) ? 4 : 2}
              strokeWidth={warnings.has(i) ? 1.5 : 0}
              className={
                warnings.has(i)
                  ? "stroke-card fill-amber-500"
                  : "fill-brand-primary"
              }
            />
          ))}
          {numbers.map((visit) => (
            <text
              key={`${visit.shape.id}-${visit.current}`}
              x={x(visit.d)}
              y={62}
              textAnchor="middle"
              className="fill-muted-foreground text-[11px] tabular-nums"
            >
              {visit.number}
            </text>
          ))}
        </svg>
      </button>
    </div>
  );
}
