// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

it("places a dragged radius on the new point, preserving it when the outgoing leg is placed", () => {
  const params = interactionParams();
  params.activeTool = "polyline";
  params.draftPath = [{ x: 1, y: 2, z: 4.6 }];
  let pointer = { x: 120, y: 51 };
  const stage = {
    isDragging: () => false,
    getRelativePointerPosition: () => pointer,
    scaleX: () => 1,
  } as unknown as Stage;
  params.stageRef.current = stage;
  params.setDraftPath = (value) => {
    params.draftPath =
      typeof value === "function" ? value(params.draftPath) : value;
  };
  const { result, rerender } = renderHook(() =>
    useTrackCanvasInteractions(params)
  );
  const click = () =>
    result.current.onMouseDown({
      target: stage,
      evt: new MouseEvent("mousedown", {
        button: 0,
        clientX: 120,
        clientY: 51,
      }),
    });
  act(click);
  act(() =>
    result.current.onMouseMove({
      evt: new MouseEvent("mousemove", {
        buttons: 1,
        clientX: 168,
        clientY: 51,
      }),
    })
  );
  expect(result.current.radiusPreview).toMatchObject({
    radius: 2,
    grip: { x: 7, y: 2 },
    touch: false,
  });
  act(() => result.current.onMouseUp());
  rerender();
  pointer = { x: 120, y: 216 };
  act(click);
  expect(params.draftPath).toEqual([
    { x: 1, y: 2, z: 4.6 },
    { x: 5, y: 2, z: 4.6, turnRadius: 2 },
    { x: 5, y: 9, z: 4.6 },
  ]);
});
it("finishes an open line on its last point and lets Alt bypass alignment", () => {
  const params = interactionParams();
  params.activeTool = "polyline";
  params.draftPath = [
    { x: 1, y: 2 },
    { x: 5, y: 2 },
  ];
  let pointer = { x: 120, y: 48 };
  const stage = {
    getRelativePointerPosition: () => pointer,
    scaleX: () => 1,
  } as unknown as Stage;
  params.stageRef.current = stage;
  const { result } = renderHook(() => useTrackCanvasInteractions(params));
  act(() =>
    result.current.onMouseDown({
      target: stage,
      evt: new MouseEvent("mousedown"),
    })
  );
  expect(params.finalizePath).toHaveBeenCalledWith(false);
  expect(params.setDraftPath).not.toHaveBeenCalled();
  pointer = { x: 123, y: 216 };
  act(() =>
    result.current.onMouseDown({
      target: stage,
      evt: new MouseEvent("mousedown", { altKey: true }),
    })
  );
  const append = vi.mocked(params.setDraftPath).mock.calls[0][0];
  expect(
    typeof append === "function" && append(params.draftPath).at(-1)
  ).toEqual({ x: 5.125, y: 9, z: 0, freehand: true });
});
it("commits a touch radius once and suppresses the follow-up tap", () => {
  const params = interactionParams();
  params.activeTool = "polyline";
  params.isMobile = true;
  params.draftPath = [{ x: 1, y: 2, z: 1.2 }];
  const stage = {
    scaleX: () => 1,
    scaleY: () => 1,
    x: () => 0,
    y: () => 0,
    container: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }),
  } as unknown as Stage;
  params.stageRef.current = stage;
  const { result } = renderHook(() => useTrackCanvasInteractions(params));
  const touch = (x: number) => ({
    cancelable: true,
    preventDefault: vi.fn(),
    touches: [{ clientX: x, clientY: 144 }],
  });
  const start = touch(120);
  act(() =>
    result.current.onTouchStart({
      target: stage,
      evt: start as unknown as TouchEvent,
    })
  );
  expect(start.preventDefault).toHaveBeenCalled();
  act(() =>
    result.current.onTouchMove({ evt: touch(168) as unknown as TouchEvent })
  );
  act(() =>
    result.current.onTouchEnd({ evt: { touches: [] } as unknown as TouchEvent })
  );
  act(() => result.current.onTap({ target: stage }));
  expect(params.setDraftPath).toHaveBeenCalledOnce();
  const append = vi.mocked(params.setDraftPath).mock.calls[0][0];
  expect(
    typeof append === "function" && append(params.draftPath).at(-1)
  ).toEqual({ x: 5, y: 6, z: 1.2, turnRadius: 2 });
  expect(params.finalizePath).not.toHaveBeenCalled();
});

it("ignores both releases from a pinch while drawing and accepts the next tap", () => {
  const params = interactionParams();
  params.activeTool = "polyline";
  params.isMobile = true;
  params.draftPath = [{ x: 1, y: 2 }];
  const stage = {
    scaleX: () => 1,
    scaleY: () => 1,
    x: () => 0,
    y: () => 0,
    stopDrag: vi.fn(),
    getRelativePointerPosition: () => ({ x: 120, y: 144 }),
    container: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }),
  } as unknown as Stage;
  params.stageRef.current = stage;
  const { result } = renderHook(() => useTrackCanvasInteractions(params));
  const touch = (...xs: number[]) =>
    ({
      cancelable: true,
      preventDefault: vi.fn(),
      touches: xs.map((clientX) => ({ clientX, clientY: 144 })),
    }) as unknown as TouchEvent;
  act(() => result.current.onTouchStart({ target: stage, evt: touch(120) }));
  act(() => result.current.onTouchMove({ evt: touch(168) }));
  expect(result.current.radiusPreview).toBeTruthy();
  act(() =>
    result.current.onTouchStart({ target: stage, evt: touch(168, 240) })
  );
  expect(result.current.radiusPreview).toBeNull();
  for (const evt of [touch(168), touch()]) {
    act(() => result.current.onTouchEnd({ evt }));
    act(() => result.current.onTap({ target: stage }));
  }
  expect(params.setDraftPath).not.toHaveBeenCalled();
  act(() => result.current.onTouchStart({ target: stage, evt: touch(120) }));
  act(() => result.current.onTouchEnd({ evt: touch() }));
  act(() => result.current.onTap({ target: stage }));
  expect(params.setDraftPath).toHaveBeenCalledOnce();
});

it("pans ten times from a line without placing points or selecting a segment", () => {
  const params = interactionParams();
  params.isMobile = true;
  params.onMobileSelectedPathSegmentTap = vi.fn();
  const position = vi.fn();
  const stage = {
    scaleX: () => 1,
    scaleY: () => 1,
    x: () => 0,
    y: () => 0,
    position,
    batchDraw: vi.fn(),
    container: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }),
  } as unknown as Stage;
  params.stageRef.current = stage;
  const target = { name: () => "race-line-segment" };
  const { result } = renderHook(() => useTrackCanvasInteractions(params));
  const touch = (y: number) =>
    ({
      preventDefault: vi.fn(),
      touches: [{ clientX: 120, clientY: y }],
    }) as unknown as TouchEvent;
  for (let i = 0; i < 10; i++) {
    act(() => result.current.onTouchStart({ target, evt: touch(140) }));
    act(() => result.current.onTouchMove({ evt: touch(145) }));
    act(() => result.current.onTouchMove({ evt: touch(180) }));
    act(() =>
      result.current.onTouchEnd({
        evt: { touches: [] } as unknown as TouchEvent,
      })
    );
    act(() => result.current.onTap({ target: stage }));
  }
  expect(position).toHaveBeenCalledTimes(10);
  expect(params.setDraftPath).not.toHaveBeenCalled();
  expect(params.onMobileSelectedPathSegmentTap).not.toHaveBeenCalled();
  expect(params.setSelection).not.toHaveBeenCalled();
});
