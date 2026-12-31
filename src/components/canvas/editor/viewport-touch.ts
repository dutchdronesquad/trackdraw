import type { Node as KonvaNode } from "konva/lib/Node";
import type { Stage } from "konva/lib/Stage";

/** Name of nodes that react to a tap but let a dragging finger move the map. */
export const PAN_THROUGH = "pan-through";

// The first touch can be owned by a shape, the second by empty canvas.
// Associate pending work with the original event, independent of hit testing.
const pending = new WeakMap<TouchEvent, () => void>();

export function onTouchInterrupted(event: TouchEvent, cancel: () => void) {
  pending.set(event, cancel);
}

// Konva's stopDrag emits dragend synchronously with the supplied native event.
export function interruptedDrag(event: Event | undefined) {
  return event?.type === "touchstart";
}

export function captureViewportTouches(
  stage: Stage,
  handle: (event: TouchEvent) => void
) {
  const container = stage.container();
  let first: TouchEvent | undefined;
  let navigating = false;
  function capture(event: TouchEvent) {
    const count = event.touches.length;
    if (event.type === "touchstart" && count === 1) {
      first = event;
      navigating = false;
      return;
    }
    if (!navigating && event.type === "touchstart" && count >= 2) {
      navigating = true;
      if (first) pending.get(first)?.();
      first = undefined;
      // Stop only active drags. Stopping a pending Konva drag emits a
      // spurious dragend even when the object has never moved.
      if (stage.isDragging()) stage.stopDrag(event);
      for (const node of stage.find((node: KonvaNode) => node.isDragging()))
        node.stopDrag(event);
    }
    if (!count) first = undefined;
    if (!navigating) return;
    // Keep the remaining finger away from shape taps and Konva's window
    // drag listener until both fingers have lifted.
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    handle(event);
    if (!count) navigating = false;
  }
  const controller = new AbortController();
  for (const type of [
    "touchstart",
    "touchmove",
    "touchend",
    "touchcancel",
  ] as const) {
    container.addEventListener(type, capture, {
      capture: true,
      passive: false,
      signal: controller.signal,
    });
  }
  return () => controller.abort();
}
