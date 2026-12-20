// @vitest-environment happy-dom
import { cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  useTrackCanvasShortcuts,
  type TrackCanvasShortcutsParams,
} from "@/components/canvas/editor/useTrackCanvasShortcuts";
afterEach(cleanup);
it.each([1, 2, 3])(
  "Escape finishes only a drawable Race Line with %i points",
  (count) => {
    const props: TrackCanvasShortcutsParams = {
      activeTool: "polyline",
      addShapes: vi.fn(),
      cancelDraftPath: vi.fn(),
      containerRef: { current: null },
      designFieldGridStep: 1,
      shapeById: {},
      draftPath: Array.from({ length: count }, (_, x) => ({ x, y: 1 })),
      duplicateShapes: vi.fn(),
      effectiveVertexSel: null,
      finalizePath: vi.fn(),
      fitFieldToViewport: vi.fn(),
      beginInteraction: vi.fn(),
      nudgeShapes: vi.fn(),
      pauseHistory: vi.fn(),
      removeShapes: vi.fn(),
      removePolylinePoint: vi.fn(),
      resumeHistory: vi.fn(),
      rotateShapes: vi.fn(),
      selection: [],
      setActiveTool: vi.fn(),
      undoDraftPoint: vi.fn(),
      setManualView: vi.fn(),
      setSelection: vi.fn(),
      setVertexSel: vi.fn(),
      endInteraction: vi.fn(),
    };
    renderHook(() => useTrackCanvasShortcuts(props));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(props.finalizePath).toHaveBeenCalledTimes(count >= 2 ? 1 : 0);
    expect(props.cancelDraftPath).toHaveBeenCalledTimes(count < 2 ? 1 : 0);
  }
);
