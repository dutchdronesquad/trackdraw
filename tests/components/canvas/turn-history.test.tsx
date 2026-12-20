// @vitest-environment happy-dom
import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useUndoRedo } from "@/hooks/editor/useUndoRedo";
import { useEditor } from "@/store/editor";
import { resetEditorStore, polylineDraft } from "../../helpers/editor-store";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("handles one shortcut for both the shell and header", () => {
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
  renderHook(() => useUndoRedo());
  renderHook(() => useUndoRedo(false));
  act(() => {
    for (const turnRadius of [2, 2.1]) {
      vi.advanceTimersByTime(10);
      editor.updatePolylinePoint(id, 1, { turnRadius });
    }
  });
  fireEvent.keyDown(document.body, { key: "z", metaKey: true });
  expect(useEditor.getState().track.design.shapeById[id]).toMatchObject({
    points: [{}, { turnRadius: 2 }, {}],
  });
  fireEvent.keyDown(document.body, { key: "z", metaKey: true, shiftKey: true });
  expect(useEditor.getState().track.design.shapeById[id]).toMatchObject({
    points: [{}, { turnRadius: 2.1 }, {}],
  });
});
