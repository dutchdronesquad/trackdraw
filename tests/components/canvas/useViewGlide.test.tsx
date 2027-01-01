// @vitest-environment happy-dom
import { renderHook } from "@testing-library/react";
import type { Stage } from "konva/lib/Stage";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useViewGlide } from "@/components/canvas/useViewGlide";

let reduced = false;
let view = { x: 0, y: 0, scale: 1 };
const stage = {
  x: () => view.x,
  y: () => view.y,
  scaleX: () => view.scale,
  scale: ({ x }: { x: number }) => (view = { ...view, scale: x }),
  position: (to: { x: number; y: number }) => (view = { ...view, ...to }),
  container: () => document.body,
} as unknown as Stage;
const target = { x: 100, y: -40, scale: 2 };

beforeEach(() => {
  reduced = false;
  view = { x: 0, y: 0, scale: 1 };
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const setup = () =>
  renderHook(() => useViewGlide({ current: stage }, vi.fn())).result.current;

it("glides to the target and ends exactly there", () => {
  const { moveView, getTargetView } = setup();
  moveView(target, true);
  vi.advanceTimersByTime(100);
  expect(view.x).toBeGreaterThan(0);
  expect(view.x).toBeLessThan(100);
  expect(getTargetView()).toEqual(target);
  vi.advanceTimersByTime(400);
  expect(view).toEqual(target);
});

it("moves at once with reduced motion", () => {
  reduced = true;
  setup().moveView(target, true);
  expect(view).toEqual(target);
});

it("leaves the view alone after a touch or another change", () => {
  const { moveView, stopGlide, getTargetView } = setup();
  moveView(target, true);
  vi.advanceTimersByTime(100);
  stopGlide();
  const stopped = { ...view };
  vi.advanceTimersByTime(400);
  expect(view).toEqual(stopped);

  moveView(target, true);
  vi.advanceTimersByTime(50);
  view = { x: 7, y: 7, scale: 1 };
  vi.advanceTimersByTime(400);
  expect(view).toEqual({ x: 7, y: 7, scale: 1 });
  expect(getTargetView()).toEqual(view);
});
