import { useMemo, useRef, useEffect, type PointerEvent } from "react";
import { MoveHorizontal } from "lucide-react";
import { useTranslations } from "use-intl";
import { useEditor } from "@/store/editor";
import { mobileGripAngle } from "@/lib/track/waypoint-edit";
import { prepareFlow } from "@/lib/track/flow-edit";
import type { PolylineShape } from "@/lib/types";

export function FlowGrip({
  path,
  mobile,
  idx,
  pixelsPerMeter,
  anchor,
  bottomInset,
}: {
  path: PolylineShape;
  mobile: boolean;
  idx: number;
  pixelsPerMeter: number;
  anchor: { x: number; y: number; width: number; height: number };
  bottomInset: number;
}) {
  const t = useTranslations("editor.raceLinePoint");
  const id = path.id;
  const base = useEditor((s) => s.track.design.shapeById[id]);
  const source = base?.kind === "polyline" ? base : path;
  const plan = useMemo(() => prepareFlow(source, idx, "grip"), [source, idx]);
  const session = useRef<{
    pointer: number;
    angle: number;
    x: number;
    y: number;
    points?: PolylineShape["points"];
  } | null>(null);
  useEffect(
    () => () => {
      if (session.current?.points) useEditor.getState().clearLiveShapePatch(id);
      session.current = null;
    },
    [id, idx]
  );
  const { x, y } = plan.tangent,
    len = Math.hypot(x, y);
  if (len < 1e-6) return null;
  const sign =
    anchor.x + (75 * x) / len < 20 ||
    anchor.x + (75 * x) / len > anchor.width - 20 ||
    anchor.y + (75 * y) / len < 20 ||
    anchor.y + (75 * y) / len > anchor.height - bottomInset
      ? -1
      : 1;
  const initial = source.points[idx].flowGrip ?? 1;
  const reach = 22 + 38 * (path.points[idx].flowGrip ?? 1);
  const preferred = Math.atan2(sign * y, sign * x);
  // Use the committed reach so the axis stays fixed during live drag previews.
  const angle = mobile
    ? mobileGripAngle(
        source,
        idx,
        pixelsPerMeter,
        anchor,
        bottomInset,
        preferred,
        22 + 38 * initial
      )
    : preferred;
  function adjust(change: number) {
    const value = Math.max(0.26, Math.min(2.1, initial + change));
    const delta =
      (value - initial) *
      Math.min(0.75, 38 / (pixelsPerMeter * plan.peak * len));
    const points = plan.apply(delta * x, delta * y).slice();
    points[idx] = { ...points[idx], flowGrip: value };
    return points;
  }
  function finish(e: PointerEvent, commit: boolean) {
    const active = session.current;
    if (!active || active.pointer !== e.pointerId) return;
    session.current = null;
    if (!active.points) return;
    const editor = useEditor.getState();
    editor.clearLiveShapePatch(id);
    if (commit) editor.setPolylinePoints(id, active.points);
  }
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div
        className="absolute origin-left border-t-2 border-dashed border-violet-600"
        style={{
          left: anchor.x,
          top: anchor.y,
          width: reach,
          transform: "rotate(" + angle + "rad)",
        }}
      >
        <button
          type="button"
          aria-label={t("flowGrip")}
          title={t("flowGrip")}
          className="pointer-events-auto absolute right-0 grid size-11 translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center active:cursor-grabbing"
          onPointerDown={(e) => {
            if (e.button || session.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            session.current = {
              pointer: e.pointerId,
              angle,
              x: e.clientX,
              y: e.clientY,
            };
          }}
          onPointerMove={(e) => {
            const a = session.current;
            if (!a || e.pointerId !== a.pointer) return;
            const d =
              (e.clientX - a.x) * Math.cos(a.angle) +
              (e.clientY - a.y) * Math.sin(a.angle);
            if (!a.points && Math.abs(d) < 3) return;
            a.points = adjust(d / 38);
            useEditor
              .getState()
              .setLiveShapePatch(id, { kind: "polyline", points: a.points });
          }}
          onPointerUp={(e) => finish(e, true)}
          onPointerCancel={(e) => finish(e, false)}
          onLostPointerCapture={(e) => finish(e, false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.stopPropagation();
              e.preventDefault();
              useEditor
                .getState()
                .setPolylinePoints(
                  id,
                  adjust(e.key === "ArrowLeft" ? -0.1 : 0.1)
                );
            }
          }}
        >
          <MoveHorizontal className="size-6 rounded-full border-2 border-white bg-[#7037d2] p-0.5 text-white shadow-md" />
        </button>
      </div>
    </div>
  );
}
