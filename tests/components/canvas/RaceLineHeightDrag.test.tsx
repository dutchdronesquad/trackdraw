// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ThreeEvent } from "@react-three/fiber";
import { afterEach, expect, it, vi } from "vitest";
import { useTrackPreview3DInteractions } from "@/components/canvas/editor/useTrackPreview3DInteractions";
import { useEditor } from "@/store/editor";
import {
  resetEditorStore,
  polylineDraft,
  gateDraft,
  expectPastStatesCount,
} from "../../helpers/editor-store";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it.each(["mouseup", "blur"])(
  "previews the opening height and ends a 3D drag on %s",
  (end) => {
    const editor = resetEditorStore();
    editor.addShape(gateDraft({ x: 0, y: 0 }));
    const id = editor.addShape(polylineDraft());
    editor.clearHistory();
    vi.advanceTimersByTime(1000);
    const design = useEditor.getState().track.design;
    const line = design.shapeById[id];
    if (line.kind !== "polyline") throw new Error();
    const { result } = renderHook(() =>
      useTrackPreview3DInteractions({
        ...editor,
        shapeById: design.shapeById,
        selectedPolyline: line,
        syncSplitView: false,
      })
    );
    act(() =>
      result.current.handleElevationDragStart(
        {
          nativeEvent: new PointerEvent("pointerdown", { clientY: 100 }),
          stopPropagation() {},
        } as ThreeEvent<PointerEvent>,
        0
      )
    );
    const requestFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockReturnValue(1);
    act(() => {
      window.dispatchEvent(new MouseEvent("mousemove", { clientY: 70 }));
      expect(requestFrame).toHaveBeenCalledOnce();
      requestFrame.mock.calls[0][0](0);
    });
    expect(useEditor.getState().ui.vertexSelection).toEqual({
      shapeId: id,
      idx: 0,
    });
    expect(useEditor.getState().ui.liveShapePatches[id]).toMatchObject({
      points: [{ z: 0.7 }, { z: 0 }],
    });
    expectPastStatesCount(0);
    act(() => {
      window.dispatchEvent(new Event(end));
    });
    const state = useEditor.getState();
    expect(state.ui.liveShapePatches[id]).toBeUndefined();
    expect(state.track.design.shapeById[id]).toMatchObject({
      points: [{ z: end === "mouseup" ? 0.7 : 0 }, { z: 0 }],
    });
    expectPastStatesCount(end === "mouseup" ? 1 : 0);
  }
);
