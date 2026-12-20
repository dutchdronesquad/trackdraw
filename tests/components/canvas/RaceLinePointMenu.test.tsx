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
      <RaceLinePointMenu
        railRef={{ current: null }}
        mobile={mobile}
        path={path}
        idx={1}
      />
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
        railRef={{ current: null }}
        mobile={mobile}
        path={{ ...path, locked: true }}
        idx={1}
      />
    );
    expect(screen.queryByRole("button")).toBeNull();
  }
);
