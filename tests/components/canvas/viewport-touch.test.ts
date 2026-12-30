// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import type { Stage } from "konva/lib/Stage";
import {
  captureViewportTouches,
  interruptedDrag,
  onTouchInterrupted,
} from "@/components/canvas/editor/viewport-touch";

function fixture() {
  const container = document.createElement("div");
  const content = container.appendChild(document.createElement("canvas"));
  const stopDrag = vi.fn();
  const active = { isDragging: () => true, stopDrag };
  const ready = { isDragging: () => false, stopDrag: vi.fn() };
  const stage = {
    container: () => container,
    isDragging: () => false,
    find: (predicate: (node: typeof active) => boolean) =>
      [active, ready].filter(predicate),
  } as unknown as Stage;
  const cancel = vi.fn();
  const viewport = vi.fn();
  const detach = captureViewportTouches(stage, viewport);
  const edit = vi.fn((evt: TouchEvent) => onTouchInterrupted(evt, cancel));
  content.addEventListener("touchstart", edit);
  const end = vi.fn();
  content.addEventListener("touchend", end);
  function send(type: string, ...ids: number[]) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "touches", {
      value: ids.map((identifier) => ({ identifier })),
    });
    content.dispatchEvent(event);
    return event;
  }
  return { send, edit, end, cancel, viewport, stopDrag, ready, detach };
}

it.each([1, 2])(
  "cancels the first edit before zoom, even with finger %i remaining",
  (remaining) => {
    const { send, edit, end, cancel, viewport, stopDrag, ready, detach } =
      fixture();
    send("touchstart", 1);
    const second = send("touchstart", 1, 2);
    expect(second.defaultPrevented).toBe(true);
    expect(cancel).toHaveBeenCalledBefore(viewport);
    expect(stopDrag).toHaveBeenCalledBefore(viewport);
    expect(interruptedDrag(stopDrag.mock.calls[0][0])).toBe(true);
    expect(ready.stopDrag).not.toHaveBeenCalled();
    send("touchmove", 1, 2);
    send("touchend", remaining);
    send("touchmove", remaining);
    send("touchend");
    expect(edit).toHaveBeenCalledTimes(1);
    expect(end).not.toHaveBeenCalled();
    expect(viewport).toHaveBeenCalledTimes(5);
    send("touchstart", 3);
    send("touchend");
    expect(edit).toHaveBeenCalledTimes(2);
    expect(end).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledOnce();
    detach();
  }
);

it("clears ownership on cancellation and detaches during unmount", () => {
  const { send, edit, viewport, detach } = fixture();
  send("touchstart", 1, 2);
  send("touchcancel");
  send("touchstart", 3);
  expect(edit).toHaveBeenCalledOnce();
  detach();
  send("touchstart", 3, 4);
  expect(viewport).toHaveBeenCalledTimes(2);
});
