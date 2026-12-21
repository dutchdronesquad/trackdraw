import type { HTMLAttributes } from "react";
import { MoveHorizontal } from "lucide-react";
import { useEditor } from "@/store/editor";
import type { PolylinePoint } from "@/lib/types";
import type { waypointGrip } from "@/lib/track/waypoint-edit";
import { Button } from "@/components/ui/button";

type Props = {
  point: PolylinePoint;
  grip: NonNullable<ReturnType<typeof waypointGrip>>;
  anchor: { x: number; y: number; width: number; height: number };
  pixelsPerMeter: number;
  label: string;
  hideLabel: boolean;
  mobile: boolean;
  handlers: HTMLAttributes<HTMLElement>;
  onFocusRadius: () => void;
  bottomInset: number;
};

const blue = "#2465f5";
export function WaypointGrip({
  point,
  grip,
  anchor,
  pixelsPerMeter: ppm,
  label,
  handlers,
  hideLabel,
  mobile,
  onFocusRadius,
  bottomInset,
}: Props) {
  const shapes = useEditor((state) => state.track.design.shapeById);
  const x = anchor.x,
    y = anchor.y;
  const px = (p: PolylinePoint) => x + (p.x - point.x) * ppm;
  const py = (p: PolylinePoint) => y + (p.y - point.y) * ppm;
  const { turn, radius, ratio } = grip;
  // Reserve space for the label and the fixed bar even for an oversized circle.
  const bottom = anchor.height - bottomInset;
  const travelX =
    grip.x === 0
      ? Infinity
      : ((grip.x > 0 ? anchor.width - 26 : 26) - x) / grip.x;
  const travelY =
    grip.y === 0 ? Infinity : ((grip.y > 0 ? bottom - 22 : 42) - y) / grip.y;
  const length = Math.max(
    34,
    Math.min(32 + radius * ppm * ratio, travelX, travelY)
  );
  const gx = x + length * grip.x,
    gy = y + length * grip.y;
  const half = label.length * 3.6 + 10;
  // Prefer below the grip. Keep labels off gates, the waypoint and the bar.
  const obstacles = Object.values(shapes).filter((s) => s.kind !== "polyline");
  const candidates = [
    [0, 31],
    [0, -31],
    [half + 21, 0],
    [-half - 21, 0],
    [half + 15, 32],
    [-half - 15, 32],
  ];
  const [dx, dy] = candidates.find(([dx, dy]) => {
    const left = gx + dx,
      top = gy + dy;
    if (left < half || left > anchor.width - half || top < 20 || top > bottom)
      return false;
    if (Math.abs(left - x) < half + 12 && Math.abs(top - y) < 26) return false;
    return obstacles.every(
      (p) =>
        Math.abs(px(p) - left) > half + ppm || Math.abs(py(p) - top) > ppm + 14
    );
  }) ?? [0, gy > bottom - 32 ? -31 : 31];
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <svg
        aria-hidden
        className="absolute inset-0 size-full"
        stroke={blue}
        fill="none"
        strokeWidth="1.5"
      >
        <line
          x1={x}
          y1={y}
          x2={gx}
          y2={gy}
          strokeDasharray={turn ? undefined : "4 4"}
        />
        {turn && (
          <>
            <circle
              cx={px(turn.center)}
              cy={py(turn.center)}
              r={radius * ppm}
              strokeDasharray="4 4"
            />
            <circle
              cx={px(turn.center)}
              cy={py(turn.center)}
              r="3"
              fill={blue}
            />
            {[turn.entry[0], turn.exit.at(-1)!].map((p, i) => (
              <circle key={i} cx={px(p)} cy={py(p)} r="3" fill="white" />
            ))}
          </>
        )}
      </svg>
      <Button
        size="icon"
        variant="ghost"
        data-waypoint-value="turnRadius"
        aria-label={label}
        type="button"
        {...handlers}
        className={
          "pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full hover:bg-transparent active:cursor-grabbing " +
          (mobile ? "size-11" : "size-9")
        }
        style={{ left: gx, top: gy }}
        onClick={(e) => {
          if (e.detail === 0) onFocusRadius();
        }}
      >
        <span
          className="grid size-5 place-items-center rounded-full border-2 shadow-sm"
          style={{
            background: turn ? blue : "white",
            borderColor: turn ? "white" : blue,
            color: turn ? "white" : blue,
          }}
        >
          <MoveHorizontal
            style={{
              transform: "rotate(" + Math.atan2(grip.y, grip.x) + "rad)",
            }}
            className="size-3.5"
          />
        </span>
      </Button>
      {!hideLabel && (
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-white shadow-sm"
          style={{
            left: gx + dx,
            top: gy + dy,
            background: turn?.clamped ? "#a54b04" : blue,
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
