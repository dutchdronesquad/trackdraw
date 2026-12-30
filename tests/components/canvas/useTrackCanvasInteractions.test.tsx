// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID } from "@/lib/track/elements/catalog";
import type { Stage } from "konva/lib/Stage";
import { useTrackCanvasInteractions } from "@/components/canvas/editor/useTrackCanvasInteractions";

type Params = Parameters<typeof useTrackCanvasInteractions>[0];
function interactionParams(): Params {
  return {
    activeTool: "select",
    activePresetId: null,
    activePlacementElementId: {},
    addShape: vi.fn(),
    addShapes: vi.fn(),
    contentDragActiveRef: { current: false },
    designField: { gridStep: 1, ppm: 24 },
    designShapes: [],
    disableTouchGestures: false,
    draftPath: [],
    finalizePath: vi.fn(),
    isMobile: false,
    lastPinchCenterRef: { current: null },
    lastPinchDistRef: { current: null },
    lastTouchPosRef: { current: null },
    lastTouchStartClientRef: { current: null },
    lastTouchStagePointRef: { current: null },
    touchMovedRef: { current: false },
    marqueeAdditiveRef: { current: false },
    marqueeOriginRef: { current: null },
    marqueeRect: null,
    readOnly: false,
    snapEnabled: true,
    selection: [],
    setActiveTool: vi.fn(),
    setActivePresetId: vi.fn(),
    setCursor: vi.fn(),
    setDraftPath: vi.fn(),
    setDraftForceClosed: vi.fn(),
    setIsStageDragging: vi.fn(),
    setManualView: vi.fn(),
    setMarqueeRect: vi.fn(),
    setSelection: vi.fn(),
    setSnapTarget: vi.fn(),
    setZoom: vi.fn(),
    shapeRefs: { current: {} },
    snapTarget: null,
    stageRef: { current: {} as Stage },
    stepPx: 24,
    suppressTapRef: { current: false },
    syncTransform: vi.fn(),
    touchInteractionModeRef: { current: "none" },
  };
}
afterEach(cleanup);

describe("stage drag ownership", () => {
  it("does not treat bubbled shape or waypoint drags as viewport gestures", () => {
    const params = interactionParams();
    const { result } = renderHook(() => useTrackCanvasInteractions(params));
    act(() => {
      for (const target of [{ shapeId: "gate" }, { waypointIndex: 0 }]) {
        result.current.onStageDragStart({ target });
        for (let move = 0; move < 60; move++) {
          result.current.onStageDragMove({ target });
        }
        result.current.onStageDragEnd({ target });
      }
    });
    expect(params.setIsStageDragging).not.toHaveBeenCalled();
    expect(params.setManualView).not.toHaveBeenCalled();
    expect(params.syncTransform).not.toHaveBeenCalled();
  });

  it("keeps actual stage panning and view synchronization working", () => {
    const params = interactionParams();
    const { result } = renderHook(() => useTrackCanvasInteractions(params));
    const event = { target: params.stageRef.current };
    act(() => {
      result.current.onStageDragStart(event);
      result.current.onStageDragMove(event);
      result.current.onStageDragEnd(event);
    });
    expect(params.setIsStageDragging).toHaveBeenNthCalledWith(1, true);
    expect(params.setIsStageDragging).toHaveBeenNthCalledWith(2, false);
    expect(params.setManualView).toHaveBeenCalledWith(true);
    expect(params.syncTransform).toHaveBeenCalledTimes(2);
  });
});

describe("drawing a Race Line", () => {
  it("consumes touch placements before the browser can synthesize mouse clicks", () => {
    const params = interactionParams();
    params.activeTool = "polyline";
    params.isMobile = true;
    const stage = {
      container: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }),
      x: () => 0,
      y: () => 0,
      scaleX: () => 1,
      scaleY: () => 1,
    } as unknown as Stage;
    params.stageRef.current = stage;
    const { result } = renderHook(() => useTrackCanvasInteractions(params));
    for (const clientX of [48, 96, 144, 160]) {
      const evt = new Event("touchstart", { cancelable: true });
      Object.defineProperty(evt, "touches", {
        value: [{ clientX, clientY: 72 }],
      });
      result.current.onTouchStart({ target: stage, evt: evt as TouchEvent });
      expect(evt.defaultPrevented).toBe(true);
      result.current.onTouchEnd({
        evt: { touches: [] } as unknown as TouchEvent,
      });
      result.current.onTap({ target: stage });
    }
    expect(params.setDraftPath).toHaveBeenCalledTimes(4);
    expect(params.finalizePath).not.toHaveBeenCalled();
  });

  it("still finishes once on a desktop double-click", () => {
    const params = interactionParams();
    params.activeTool = "polyline";
    const stage = {
      getRelativePointerPosition: () => ({ x: 96, y: 72 }),
    } as unknown as Stage;
    params.stageRef.current = stage;
    const { result } = renderHook(() => useTrackCanvasInteractions(params));
    for (const detail of [1, 2]) {
      result.current.onMouseDown({
        target: stage,
        evt: new MouseEvent("mousedown", { button: 0, detail }),
      });
    }
    expect(params.setDraftPath).toHaveBeenCalledTimes(1);
    expect(params.finalizePath).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])(
    "finishes on the first point without inserting a duplicate (touch %s)",
    (isMobile) => {
      const params = interactionParams();
      params.activeTool = "polyline";
      params.isMobile = isMobile;
      params.draftPath = [
        { x: 2, y: 2 },
        { x: 8, y: 4 },
        { x: 10, y: 12 },
      ];
      const stage = {
        getRelativePointerPosition: () => ({ x: 48, y: 48 }),
      } as unknown as Stage;
      params.stageRef.current = stage;
      const { result } = renderHook(() => useTrackCanvasInteractions(params));
      act(() => {
        if (isMobile) result.current.onTap({ target: stage });
        else
          result.current.onMouseDown({
            target: stage,
            evt: new MouseEvent("mousedown", { button: 0, detail: 1 }),
          });
      });
      expect(params.finalizePath).toHaveBeenCalledExactlyOnceWith(true);
      expect(params.setDraftPath).not.toHaveBeenCalled();
    }
  );
});

it.each(["release", "cancel", "pinch"])(
  "previews above the finger and handles %s while drawing",
  (action) => {
    const params = interactionParams();
    params.activeTool = "polyline";
    params.isMobile = true;
    const stage = {
      container: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }),
      x: () => 0,
      y: () => 0,
      scaleX: () => 2,
      scaleY: () => 2,
      stopDrag: vi.fn(),
    } as unknown as Stage;
    params.stageRef.current = stage;
    const { result } = renderHook(() => useTrackCanvasInteractions(params));
    const touch = (x: number) => ({ clientX: x, clientY: 144 });
    const event = (...touches: ReturnType<typeof touch>[]) => ({
      target: stage,
      evt: { touches, preventDefault: vi.fn() } as unknown as TouchEvent,
    });
    result.current.onTouchStart(event(touch(48)));
    result.current.onTouchMove(event(touch(96)));
    expect(params.setCursor).toHaveBeenCalledWith(
      expect.objectContaining({ snappedMeters: { x: 2, y: 2 } })
    );
    expect(params.setDraftPath).not.toHaveBeenCalled();
    if (action === "cancel") result.current.cancelAim();
    if (action === "pinch")
      result.current.onTouchStart(event(touch(96), touch(150)));
    result.current.onTouchEnd(event());
    result.current.onTap({ target: stage });
    expect(params.setDraftPath).toHaveBeenCalledTimes(
      action === "release" ? 1 : 0
    );
    expect(params.setCursor).toHaveBeenLastCalledWith(null);
  }
);

describe("mobile catalog placement", () => {
  function placement(repeat: boolean) {
    const params = interactionParams();
    params.activeTool = "gate";
    params.activePlacementElementId = {
      gate: MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID,
    };
    params.isMobile = true;
    const onPlaced = vi.fn();
    params.mobilePlacement = { repeat, onPlaced };
    const add = vi.fn(() => "gate-id");
    params.addShape = add;
    const stage = {
      container: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }),
      x: () => 0,
      y: () => 0,
      scaleX: () => 1,
      scaleY: () => 1,
      position: vi.fn(),
      batchDraw: vi.fn(),
    } as unknown as Stage;
    params.stageRef.current = stage;
    const { result } = renderHook(() => useTrackCanvasInteractions(params));
    function evt(...xs: number[]) {
      return {
        target: stage,
        evt: {
          touches: xs.map((clientX) => ({ clientX, clientY: 120 })),
          preventDefault: vi.fn(),
        } as unknown as TouchEvent,
      };
    }
    function finish() {
      result.current.onTouchEnd(evt());
      result.current.onTap({ target: stage });
    }
    return { params, onPlaced, add, result, evt, finish };
  }

  it("returns to selection and offers the placed shape for Again by default", () => {
    const { params, onPlaced, result, evt, finish } = placement(false);
    result.current.onTouchStart(evt(48));
    finish();
    expect(params.setActiveTool).toHaveBeenCalledExactlyOnceWith("select");
    expect(onPlaced).toHaveBeenCalledExactlyOnceWith("gate-id");
  });

  it("places the selected model once per tap and ignores pan and pinch", () => {
    const { params, add, result, evt, finish, onPlaced } = placement(true);
    result.current.onTouchStart(evt(48));
    result.current.onTouchMove(evt(90));
    finish();
    result.current.onTouchStart(evt(48));
    result.current.onTouchStart(evt(48, 120));
    result.current.onTouchEnd(evt(48));
    finish();
    expect(add).not.toHaveBeenCalled();
    for (let i = 1; i <= 5; i++) {
      result.current.onTouchStart(evt(48 * i));
      finish();
      expect(add).toHaveBeenNthCalledWith(
        i,
        expect.objectContaining({
          kind: "gate",
          x: i * 2,
          y: 5,
          width: expect.closeTo(2.1336, 4),
          height: expect.closeTo(1.8288, 4),
          meta: expect.objectContaining({
            catalog: expect.objectContaining({
              elementId: MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID,
            }),
          }),
        })
      );
    }
    expect(add).toHaveBeenCalledTimes(5);
    expect(params.setActiveTool).not.toHaveBeenCalled();
    expect(onPlaced).toHaveBeenCalledTimes(5);
  });
});
