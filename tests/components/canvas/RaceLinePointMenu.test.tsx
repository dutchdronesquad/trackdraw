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

it("drops the projected desktop position on mobile and dismisses without deleting", () => {
  const editor = resetEditorStore();
  const id = editor.addShape(polylineDraft());
  const path = useEditor.getState().track.design.shapeById[id];
  if (path.kind !== "polyline") throw new Error();
  editor.setSelection([id]);
  editor.setVertexSelection({ shapeId: id, idx: 1 });
  const railRef = { current: null as HTMLDivElement | null };
  const menu = (mobile: boolean) => (
    <RaceLinePointMenu {...{ railRef, mobile, path, idx: 1 }} />
  );
  const view = render(menu(false));
  const desktop = screen.getByRole("group");
  desktop.style.transform = "translate(740px, 360px)";
  desktop.hidden = true;
  view.rerender(menu(true));
  expect(screen.getByRole("group").style.transform).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(useEditor.getState().ui.vertexSelection).toBeNull();
  expect(useEditor.getState().track.design.shapeById[id]).toEqual(path);
});
