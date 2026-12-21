// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PassageFeedback } from "@/components/canvas/editor/PassageFeedback";
import { useEditor } from "@/store/editor";
import {
  flagDraft,
  gateDraft,
  polylineDraft,
  resetEditorStore,
} from "../../helpers/editor-store";

vi.mock("@/hooks/useMeasurementUnitSystem", () => ({
  useMeasurementUnitSystem: () => ({ unitSystem: "metric" }),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(flags: number) {
  const editor = resetEditorStore();
  const id = editor.addShape(
    polylineDraft({
      points: [
        { x: 1, y: 0 },
        { x: 1, y: 5 },
      ],
    })
  );
  editor.addShape(gateDraft({ x: 1, y: 2, name: "Start" }));
  for (let i = 0; i < flags; i++)
    editor.addShape(flagDraft({ x: 1.3, y: 1 + i, name: "Flag " + (i + 1) }));
  const shapes = useEditor.getState().track.design.shapeById;
  const original = shapes[id];
  if (original.kind !== "polyline") throw new Error();
  const focus = vi.fn();
  const props = {
    shapes,
    focus,
    original,
    path: original,
    x: 0,
    y: 0,
    scale: 10,
    top: 30,
    inlineWithLabels: true,
  };
  const { rerender } = render(<PassageFeedback {...props} />);
  return {
    focus,
    reverse: () =>
      rerender(
        <PassageFeedback
          {...props}
          path={{ ...original, points: [...original.points].reverse() }}
        />
      ),
  };
}

it("shows a passage count then identifies a direction change", () => {
  const { reverse } = setup(0);
  expect(screen.getByRole("button", { name: "1 passage" })).toBeTruthy();
  reverse();
  expect(
    screen.getByRole("button", { name: /Passage direction changed/ })
  ).toBeTruthy();
});
it("groups flag clearance warnings and centers a flagged obstacle", () => {
  const { focus } = setup(2);
  fireEvent.click(screen.getByRole("button", { name: /2 Too close to flags/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("2 route warnings")).toBeTruthy();
  expect(dialog.getByText("Other obstacles").closest("details")?.open).toBe(
    false
  );
  fireEvent.click(dialog.getByRole("button", { name: /Flag 2 Too close/ }));
  expect(focus).toHaveBeenCalledWith(1.3, 2);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("reports different warning types together", () => {
  const { reverse } = setup(1);
  reverse();
  expect(screen.getByRole("button", { name: /2 Route warnings/ })).toBeTruthy();
});
