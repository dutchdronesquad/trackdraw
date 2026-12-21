import { useEffect, useEffectEvent, useState } from "react";

// A second finger hands control to the viewport before either finger
// can commit a partial edit, even if neither finger moves again.
export function useCancelOnPinch(cancel: () => void) {
  const interrupt = useEffectEvent(cancel);
  useEffect(() => {
    const start = (event: TouchEvent) => {
      if (event.touches.length > 1) interrupt();
    };
    window.addEventListener("touchstart", start, true);
    return () => window.removeEventListener("touchstart", start, true);
  }, []);
}

type Props = {
  active: boolean;
  position: string;
  height: string;
  radius: string;
};

export function WaypointTouchValue({
  active,
  position,
  height,
  radius,
}: Props) {
  const [finger, setFinger] = useState<{
    x: number;
    y: number;
    field?: string;
  } | null>(null);
  useEffect(() => {
    const clear = () => setFinger(null);
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !event.isPrimary) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const field = target.closest<HTMLElement>("[data-waypoint-value]")
        ?.dataset.waypointValue;
      if (!field && !(target instanceof HTMLCanvasElement)) return;
      setFinger({ x: event.clientX, y: event.clientY, field });
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", clear, true);
    window.addEventListener("pointercancel", clear, true);
    return () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", clear, true);
      window.removeEventListener("pointercancel", clear, true);
    };
  }, []);
  if (!active || !finger) return null;
  const top = window.visualViewport?.offsetTop ?? 0;
  const value =
    finger.field === "z" ? height : finger.field ? radius : position;
  return (
    <span
      className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-md bg-slate-900 px-2 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-md"
      style={{
        top: finger.y - top < 124 ? finger.y + 60 : finger.y - 60,
        left: 0,
        transform: `translateX(clamp(6px, calc(${finger.x}px - 50%), calc(100vw - 100% - 6px)))`,
      }}
    >
      {value}
    </span>
  );
}
