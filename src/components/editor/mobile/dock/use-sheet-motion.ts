import { useCallback, useEffect, useRef, type RefObject } from "react";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The same curve as the drawers and the menu.
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

type Size = { sheet: number; header: number | null; cross: number };

/** How far an element is moved right now, also halfway an animation. */
function shiftOf(element: Element | null, side: boolean) {
  if (!element) return 0;
  const [x = "0", y = "0"] = getComputedStyle(element).translate.split(" ");
  return parseFloat(side ? x : y) || 0;
}

/**
 * Lets the edge of the dock move to its new place when the content changes.
 * The layout changes at once, so the canvas resizes only one time. Only the
 * background, the header and the clip of the content move, and the buttons at
 * the bottom stay under the thumb.
 *
 * `[data-dock-edge]` elements move with the edge of the sheet. `[data-dock-body]`
 * is clipped along with its `[data-dock-header]`.
 */
export function useSheetMotion(
  root: RefObject<HTMLElement | null>,
  side: boolean
) {
  const last = useRef<Size | null>(null);
  const lastHeader = useRef<Element | null>(null);
  const running = useRef<Animation[]>([]);

  const parts = useCallback(() => {
    const element = root.current;
    return {
      edges: [...(element?.querySelectorAll("[data-dock-edge]") ?? [])],
      body: element?.querySelector("[data-dock-body]") ?? null,
      header: element?.querySelector("[data-dock-header]") ?? null,
    };
  }, [root]);

  const stop = useCallback(() => {
    for (const animation of running.current) animation.cancel();
    running.current = [];
  }, []);
  useEffect(() => stop, [stop]);

  /** Show the sheet `shift` pixels lower, or let it move from there to rest. */
  const play = useCallback(
    (shift: number, headerShift: number, settle: boolean) => {
      const { edges, body, header } = parts();
      stop();
      if (!body?.animate) return;
      const move = (px: number) => ({
        translate: side ? `${px}px 0` : `0 ${px}px`,
      });
      const clip = (px: number) => ({
        clipPath: side
          ? `inset(0 0 0 ${px}px)`
          : `inset(${px}px 0 0 round 16px 16px 0 0)`,
      });
      const run = (element: Element, from: Keyframe, to: Keyframe) => {
        const animation = element.animate([from, settle ? to : from], {
          duration: settle && !reducedMotion() ? 280 : 1,
          easing: EASE,
          fill: settle ? "none" : "forwards",
        });
        running.current.push(animation);
      };
      for (const edge of edges) run(edge, move(shift), move(0));
      if (header && !side) run(header, move(headerShift), move(0));
      const clipped = header || side ? headerShift : shift;
      run(body, clip(clipped), clip(0));
    },
    [parts, side, stop]
  );

  /** Call after every layout change, before the browser paints. */
  const settle = useCallback(() => {
    const element = root.current;
    if (!element) return;
    const { edges, body, header } = parts();
    const box = body?.getBoundingClientRect();
    const size: Size = {
      sheet: side ? element.offsetWidth : element.offsetHeight,
      header: header && body ? (body as HTMLElement).offsetHeight : null,
      cross: side ? element.offsetHeight : element.offsetWidth,
    };
    const old = last.current;
    last.current = size;
    const sameHeader = lastHeader.current === header;
    lastHeader.current = header;
    // Turning the phone or resizing the window is not a change of the sheet.
    if (!old || !box || old.cross !== size.cross) return stop();
    if (old.sheet === size.sheet && old.header === size.header) return;
    const edge = shiftOf(edges[0] ?? null, side);
    const shift = size.sheet - old.sheet + edge;
    const headerShift =
      side || size.header === null || old.header === null
        ? shift
        : size.header -
          old.header +
          (sameHeader ? shiftOf(header, side) : edge);
    if (reducedMotion() || (Math.abs(shift) < 1 && Math.abs(headerShift) < 1))
      return stop();
    play(shift, headerShift, true);
  }, [parts, play, root, side, stop]);

  /** Hold the edge at a distance from its place, while a finger drags it. */
  const hold = useCallback(
    (shift: number) => play(shift, shift, false),
    [play]
  );

  /** Move back to rest after a drag that changed nothing. */
  const release = useCallback(() => {
    const shift = shiftOf(parts().edges[0] ?? null, side);
    if (shift) play(shift, shift, true);
  }, [parts, play, side]);

  return { settle, hold, release };
}
