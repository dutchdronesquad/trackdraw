// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProfileChart } from "@/components/inspector/views/polyline/ProfileChart";
import { useEditor } from "@/store/editor";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import { polylineDraft, resetEditorStore } from "../../helpers/editor-store";

afterEach(cleanup);
function show(selectOnRelease = false) {
  const select = vi.fn();
  resetEditorStore();
  const line = { id: "line", ...polylineDraft() };
  const change = vi.fn();
  render(
    <ProfileChart
      shape={line}
      profile={getRaceLineProfile(useEditor.getState().track.design, line)}
      measure={String}
      selected={-1}
      selectOnRelease={selectOnRelease}
      onSelect={select}
      onHover={vi.fn()}
      onChange={change}
    />
  );
  const handle = screen.getAllByRole("button")[1];
  handle.setPointerCapture = vi.fn();
  fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientY: 100 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientY: 84 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientY: 69 });
  expect(change).not.toHaveBeenCalled();
  expect(useEditor.getState().ui.liveShapePatches.line).toMatchObject({
    points: [{ z: 0 }, { z: 0.8 }],
  });
  return { handle, change, select };
}
it("previews tenths of a metre and commits just once on release", () => {
  const { handle, change } = show();
  fireEvent.pointerUp(handle, { pointerId: 1 });
  fireEvent.lostPointerCapture(handle, { pointerId: 1 });
  expect(change).toHaveBeenCalledExactlyOnceWith(1, 0.8);
  expect(useEditor.getState().ui.liveShapePatches.line).toBeUndefined();
});
it("clears the temporary height on cancellation", () => {
  const { handle, change } = show();
  fireEvent.pointerCancel(handle, { pointerId: 1 });
  expect(change).not.toHaveBeenCalled();
  expect(useEditor.getState().ui.liveShapePatches.line).toBeUndefined();
});

it("waits for the mobile profile drag to end before revealing the point", () => {
  const { handle, select } = show(true);
  expect(select).not.toHaveBeenCalled();
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(select).toHaveBeenCalledExactlyOnceWith(1);
});

it("leaves the inspected point alone on a cancelled mobile drag", () => {
  const { handle, select } = show(true);
  fireEvent.pointerCancel(handle, { pointerId: 1 });
  expect(select).not.toHaveBeenCalled();
});
