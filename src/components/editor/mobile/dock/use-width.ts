import { useCallback, useRef, useState } from "react";

/** Measured width of an element, so drawings can use real pixels. */
export function useWidth(initial: number) {
  const [width, setWidth] = useState(initial);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect();
    if (!element) return;
    const measure = () => {
      if (element.clientWidth) setWidth(element.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    observer.current = new ResizeObserver(measure);
    observer.current.observe(element);
  }, []);
  return [ref, width] as const;
}

/** Short tick when a value snaps. Phones without vibration ignore it. */
export function tick() {
  if (typeof navigator !== "undefined") navigator.vibrate?.(8);
}
