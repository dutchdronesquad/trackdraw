// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RaceLineDrawingBar } from "@/components/canvas/editor/RaceLineDrawingBar";

afterEach(cleanup);
function show(count: number, compact = false) {
  const handlers = {
    onUndo: vi.fn(),
    onDone: vi.fn(),
    onClose: vi.fn(),
    onCancel: vi.fn(),
  };
  render(
    <RaceLineDrawingBar
      count={count}
      compact={compact}
      closing={false}
      {...handlers}
    />
  );
  return handlers;
}
const button = (name: string) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;
it("keeps measurements out of the action bar and disallows incomplete routes", () => {
  show(1);
  expect(screen.queryByText("1 point")).toBeNull();

  expect(button("Finish").disabled).toBe(true);
  expect(button("Close loop").disabled).toBe(true);
});
it("offers Finish at two points and Close loop from three", () => {
  show(2);
  expect(button("Finish").disabled).toBe(false);
  expect(button("Close loop").disabled).toBe(true);
});
it.each([true, false])(
  "keeps all drawing actions accessible (compact %s)",
  (compact) => {
    const handlers = show(3, compact);
    expect(button("Undo last point").textContent).toBe(
      compact ? "" : "Undo last point"
    );
    for (const name of [
      "Undo last point",
      "Close loop",
      "Finish",
      "Discard drawing",
    ])
      fireEvent.click(button(name));
    for (const action of Object.values(handlers))
      expect(action).toHaveBeenCalledTimes(1);
    expect(button("Close loop").textContent).toBe("Close loop");
  }
);
