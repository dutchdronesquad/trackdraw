// @vitest-environment happy-dom
import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useUndoRedo } from "@/hooks/editor/useUndoRedo";
import { useEditor } from "@/store/editor";
import {
  resetEditorStore,
  ladderDraft,
  polylineDraft,
} from "../../helpers/editor-store";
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

it("keeps history behind the draft even when there are no draft points left", () => {
  const editor = resetEditorStore();
  const id = editor.addShape(ladderDraft({ x: 35, y: 23 }));
  editor.clearHistory();
  vi.advanceTimersByTime(10);
  editor.updateShape(id, { x: 42, y: 19 });
  editor.setActiveTool("polyline");
  editor.setDraftPath([
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ]);
  const { result } = renderHook(() => useUndoRedo());
  const ladder = () => useEditor.getState().track.design.shapeById[id];
  act(() => result.current.undo());
  expect(useEditor.getState().ui.draftPath).toEqual([{ x: 1, y: 1 }]);
  fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
  expect(useEditor.getState().ui.draftPath).toEqual([]);
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.undo());
  expect(ladder()).toMatchObject({ x: 42, y: 19 });
  act(() => editor.setActiveTool("select"));
  act(() => result.current.undo());
  expect(ladder()).toMatchObject({ x: 35, y: 23 });
  act(() => editor.setActiveTool("polyline"));
  expect(result.current.canRedo).toBe(false);
  act(() => result.current.redo());
  expect(ladder()).toMatchObject({ x: 35, y: 23 });
  act(() => editor.setActiveTool("select"));
  act(() => result.current.redo());
  expect(ladder()).toMatchObject({ x: 42, y: 19 });
});

it("does not undo a previous edit while a drag is being previewed", () => {
  const editor = resetEditorStore();
  const id = editor.addShape(ladderDraft({ x: 35, y: 23 }));
  editor.clearHistory();
  vi.advanceTimersByTime(10);
  editor.updateShape(id, { x: 42 });
  editor.setLiveShapePatch(id, { kind: "ladder", x: 44 });
  const { result } = renderHook(() => useUndoRedo());
  act(() => result.current.undo());
  expect(useEditor.getState().track.design.shapeById[id].x).toBe(42);
  act(() => editor.clearLiveShapePatch(id));
  act(() => result.current.undo());
  expect(useEditor.getState().track.design.shapeById[id].x).toBe(35);
});
