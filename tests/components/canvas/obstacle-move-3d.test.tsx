// @vitest-environment happy-dom

import { act, cleanup, renderHook } from "@testing-library/react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  groundPoint,
  useObstacleMove3D,
} from "@/components/canvas/editor/useObstacleMove3D";
import { serializeDesign } from "@/lib/track/design";
import { useEditor } from "@/store/editor";
import { useObstacleMove } from "@/store/obstacle-move";
import {
  expectPastStatesCount,
  gateDraft,
  resetEditorStore,
  runHistoryStep,
  setEditorTestTime,
} from "../../helpers/editor-store";

const scene = vi.hoisted(() => ({
  state: {} as { gl: { domElement: HTMLElement }; camera: unknown },
}));
vi.mock("@react-three/fiber", () => ({
  useThree: (select: (state: typeof scene.state) => unknown) =>
    select(scene.state),
}));

const RECT = new DOMRect(0, 0, 100, 100);
let id: string;
let unmount: () => void;
let press: (event: ThreeEvent<PointerEvent>) => void;

const pointer = (type: string, x: number, y: number, init = {}) =>
  new PointerEvent(type, {
    clientX: x,
    clientY: y,
    pointerId: 1,
    isPrimary: true,
    button: 0,
    ...init,
  });
/** One pixel is a tenth of a metre. The centre is the field origin. */
const grab = (x = 53, y = 51, init = {}) => {
  const nativeEvent = pointer("pointerdown", x, y, init);
  act(() =>
    press({
      nativeEvent,
      stopPropagation() {},
    } as unknown as ThreeEvent<PointerEvent>)
  );
};
const send = (type: string, x = 0, y = 0, init = {}) =>
  act(() => {
    window.dispatchEvent(pointer(type, x, y, init));
  });
const live = () => useEditor.getState().ui.liveShapePatches[id];
const saved = () => useEditor.getState().track.design.shapeById[id];
const expectIdle = () => {
  expect(live()).toBeUndefined();
  expect(useObstacleMove.getState().move).toBeNull();
  expect(useEditor.getState().session.interactionSessionDepth).toBe(0);
  expect(useEditor.temporal.getState().isTracking).toBe(true);
};

beforeEach(() => {
  const editor = resetEditorStore();
  id = editor.addShape(gateDraft({ x: 0, y: 0, rotation: 30 }));
  editor.addShape(gateDraft({ x: 30, y: 30 }));
  editor.setSelection([id]);
  editor.clearHistory();
  setEditorTestTime("2026-04-13T10:00:01.000Z");

  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.set(0, 10, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const domElement = document.createElement("canvas");
  vi.spyOn(domElement, "getBoundingClientRect").mockReturnValue(RECT);
  scene.state = { gl: { domElement }, camera };
  const hook = renderHook(() => useObstacleMove3D(id, false));
  press = hook.result.current;
  unmount = hook.unmount;
});

afterEach(() => {
  cleanup();
  useObstacleMove.setState(useObstacleMove.getInitialState(), true);
  vi.useRealTimers();
});

describe("moving an obstacle in 3D", () => {
  it("previews the move and saves it once on release", () => {
    const before = saved();
    grab();
    send("pointermove", 75, 62);
    // The pointer started 0.3 m beside the anchor and keeps that offset.
    expect(live()).toEqual({ kind: "gate", x: 2, y: 1 });
    expect(saved()).toBe(before);
    expectPastStatesCount(0);

    send("pointerup", 75, 62);
    expect(saved()).toEqual({ ...before, x: 2, y: 1 });
    expectPastStatesCount(1);
    expectIdle();

    runHistoryStep(() => useEditor.temporal.getState().undo());
    expect(saved()).toMatchObject({ x: 0, y: 0, rotation: 30 });
    runHistoryStep(() => useEditor.temporal.getState().redo());
    expect(saved()).toMatchObject({ x: 2, y: 1, rotation: 30 });
  });

  it("undoes a move and a rotation separately", () => {
    grab();
    send("pointermove", 75, 62);
    send("pointerup", 75, 62);
    setEditorTestTime("2026-04-13T10:00:05.000Z");
    act(() => useEditor.getState().updateShape(id, { rotation: 45 }));
    expectPastStatesCount(2);
    runHistoryStep(() => useEditor.temporal.getState().undo());
    expect(saved()).toMatchObject({ x: 2, y: 1, rotation: 30 });
  });

  it.each(["altKey", "shiftKey", "metaKey"])(
    "skips snapping when %s is held at the start",
    (key) => {
      grab(53, 51, { [key]: true });
      send("pointermove", 75, 62);
      expect(live()?.x).toBeCloseTo(2.2);
      expect(live()?.y).toBeCloseTo(1.1);
      expect(useObstacleMove.getState().move?.snap).toBeNull();
    }
  );

  it("skips snapping when it is off", () => {
    act(() => useEditor.getState().setSnapEnabled(false));
    grab();
    send("pointermove", 75, 62);
    expect(live()?.x).toBeCloseTo(2.2);
  });

  it.each([
    ["a tap", [54, 52]],
    ["a return to the start", [80, 80]],
  ])("adds no history for %s", (_, [x, y]) => {
    const { design } = useEditor.getState().track;
    grab();
    send("pointermove", x, y);
    send("pointerup", 53, 51);
    expect(useEditor.getState().track.design).toBe(design);
    expectPastStatesCount(0);
    expectIdle();
  });

  it("keeps the last valid position when the pointer leaves the ground", () => {
    grab();
    send("pointermove", 75, 62);
    const camera = scene.state.camera as THREE.Camera;
    camera.rotation.set(Math.PI / 2, 0, 0);
    camera.updateMatrixWorld();
    send("pointermove", 90, 5);
    send("pointerup", 95, 1);
    expect(saved()).toMatchObject({ x: 2, y: 1 });
  });

  const cancels: [string, () => void][] = [
    [
      "Escape",
      () =>
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    ],
    ["blur", () => window.dispatchEvent(new Event("blur"))],
    ["lost input", () => window.dispatchEvent(pointer("pointercancel", 0, 0))],
    [
      "a second touch",
      () =>
        window.dispatchEvent(pointer("pointerdown", 9, 9, { pointerId: 2 })),
    ],
    ["a tool change", () => useEditor.getState().setActiveTool("gate")],
    ["a new selection", () => useEditor.getState().setSelection([])],
    ["unmount", () => unmount()],
  ];
  it.each(cancels)("restores the obstacle on %s", (_, cancel) => {
    const { design } = useEditor.getState().track;
    grab();
    send("pointermove", 75, 62);
    expect(live()).toEqual({ kind: "gate", x: 2, y: 1 });
    act(cancel);
    expectIdle();
    send("pointermove", 90, 90);
    send("pointerup", 90, 90);
    expect(live()).toBeUndefined();
    expect(useEditor.getState().track.design).toBe(design);
    expectPastStatesCount(0);
  });

  it("continues when a focused button loses focus", () => {
    const button = document.body.appendChild(document.createElement("button"));
    grab();
    send("pointermove", 75, 62);
    act(() => {
      button.dispatchEvent(new FocusEvent("blur"));
    });
    expect(live()).toEqual({ kind: "gate", x: 2, y: 1 });
    button.remove();
    send("pointerup", 75, 62);
    expectPastStatesCount(1);
  });

  it("cancels when the obstacle is locked", () => {
    grab();
    send("pointermove", 75, 62);
    act(() => useEditor.getState().updateShape(id, { locked: true }));
    expectIdle();
    expect(saved()).toMatchObject({ x: 0, y: 0, locked: true });
  });

  it("cancels before a delete shortcut, so the delete can be undone", () => {
    grab();
    send("pointermove", 75, 62);
    const onDelete = () => useEditor.getState().removeShapes([id]);
    window.addEventListener("keydown", onDelete, { once: true });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete" }));
    });
    expectIdle();
    expect(saved()).toBeUndefined();
    expectPastStatesCount(1);
    runHistoryStep(() => useEditor.temporal.getState().undo());
    expect(saved()).toMatchObject({ x: 0, y: 0 });
  });

  it("holds the camera after a second touch until every finger is up", () => {
    grab();
    send("pointermove", 75, 62);
    send("pointerdown", 9, 9, { pointerId: 2 });
    expect(useObstacleMove.getState().hold).toBe(true);
    send("pointerup", 75, 62);
    expect(useObstacleMove.getState().hold).toBe(true);
    send("pointerup", 9, 9, { pointerId: 2 });
    expect(useObstacleMove.getState().hold).toBe(false);
  });

  it.each([
    ["the right button", { button: 2 }],
    ["a second finger", { isPrimary: false }],
  ])("ignores %s", (_, init) => {
    grab(53, 51, init);
    expect(useObstacleMove.getState().move).toBeNull();
  });

  it("exports only saved positions", () => {
    grab();
    send("pointermove", 75, 62);
    const exported = () =>
      serializeDesign(useEditor.getState().track.design).shapes.find(
        (shape) => shape.id === id
      );
    expect(exported()).toMatchObject({ x: 0, y: 0 });
    send("pointerup", 75, 62);
    expect(exported()).toMatchObject({ x: 2, y: 1 });
  });
});

it("rejects rays along or above the horizon", () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  camera.position.set(0, 2, 10);
  camera.lookAt(0, 2, 0);
  camera.updateMatrixWorld();
  expect(groundPoint(50, 90, RECT, camera)).not.toBeNull();
  expect(groundPoint(50, 51, RECT, camera)).toBeNull();
  expect(groundPoint(50, 10, RECT, camera)).toBeNull();
  expect(groundPoint(50, 90, new DOMRect(0, 0, 0, 0), camera)).toBeNull();
});
