// @vitest-environment happy-dom
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RaceLinePointMenu } from "@/components/canvas/editor/RaceLinePointMenu";
import { useEditor } from "@/store/editor";
import {
  resetEditorStore,
  polylineDraft,
  expectPastStatesCount,
} from "../../helpers/editor-store";
vi.mock("@/hooks/useMeasurementUnitSystem", () => ({
  useMeasurementUnitSystem: () => ({ unitSystem: "metric" }),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it.each([true, false])(
  "edits a point once and protects the last two points (mobile %s)",
  (mobile) => {
    const editor = resetEditorStore();
    const id = editor.addShape(polylineDraft());
    editor.clearHistory();
    vi.advanceTimersByTime(1000);
    const path = useEditor.getState().track.design.shapeById[id];
    if (path.kind !== "polyline") throw new Error();
    const view = render(
      <RaceLinePointMenu mobile={mobile} path={path} idx={1} />
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Delete point",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Raise point" }), {
      shiftKey: true,
    });
    expect(useEditor.getState().track.design.shapeById[id]).toMatchObject({
      points: [{ z: 0 }, { z: 0.5 }],
    });
    expectPastStatesCount(1);
    view.rerender(
      <RaceLinePointMenu
        mobile={mobile}
        path={{ ...path, locked: true }}
        idx={1}
      />
    );
    expect(screen.queryByRole("button")).toBeNull();
  }
);

it("converts a point, adjusts the radius by tenths and restores the ordinary point", () => {
  const editor = resetEditorStore();
  const id = editor.addShape(
    polylineDraft({
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 5, y: 5 },
      ],
    })
  );
  editor.clearHistory();
  function Menu() {
    const path = useEditor((state) => state.track.design.shapeById[id]);
    if (path.kind !== "polyline") throw new Error();
    return <RaceLinePointMenu path={path} idx={1} mobile />;
  }
  render(<Menu />);
  function click(name: string) {
    vi.advanceTimersByTime(10);
    fireEvent.click(screen.getByRole("button", { name }));
  }
  click("Make turn");
  expect(screen.getByText("R 2.0 m")).toBeTruthy();
  click("Increase turn radius");
  expect(screen.getByText("R 2.1 m")).toBeTruthy();
  click("Make point");
  expect(
    screen.queryByRole("button", { name: "Increase turn radius" })
  ).toBeNull();
  expectPastStatesCount(3);
});
