// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MobileDock } from "@/components/editor/mobile/dock/MobileDock";
import circuit from "../../../fixtures/mobile-technical-circuit.json";
import type { DockControls } from "@/components/editor/mobile/dock/types";
import { parseDesign } from "@/lib/track/design";
import { useEditor } from "@/store/editor";
import { useMobileDock } from "@/store/mobile-dock";
import {
  clearHistoryAndCaptureUpdatedAt,
  expectPastStatesCount,
  gateDraft,
  polylineDraft,
  resetEditorStore,
  runHistoryStep,
} from "../../../helpers/editor-store";

vi.mock("@/hooks/useMeasurementUnitSystem", () => ({
  useMeasurementUnitSystem: () => ({ unitSystem: "metric" }),
}));

const undo = () => runHistoryStep(() => useEditor.temporal.getState().undo());
const controls = (): DockControls => ({
  tab: "2d",
  side: false,
  canUndo: true,
  undo,
  toggleView: vi.fn(),
  openCatalog: vi.fn(),
  openView: vi.fn(),
  openInspector: vi.fn(),
  startDrawing: vi.fn(),
  resumeDrawing: vi.fn(),
  finishDrawing: vi.fn(),
  cancelDrawing: vi.fn(),
  startMultiSelect: vi.fn(),
  exitMultiSelect: vi.fn(),
  duplicate: vi.fn(),
  remove: vi.fn(),
  group: vi.fn(),
  ungroup: vi.fn(),
  toggleLock: vi.fn(),
});

function setup(props: Partial<DockControls> = {}, multiSelect = false) {
  const shell = { ...controls(), ...props };
  render(
    <MobileDock
      controls={shell}
      multiSelect={multiSelect}
      inspectorOpen={false}
      canRedo
      redo={vi.fn()}
      fitView={vi.fn()}
    />
  );
  return shell;
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const pastHistory = () => act(() => vi.advanceTimersByTime(1000));

let gate = "";
let line = "";
beforeEach(() => {
  const editor = resetEditorStore();
  line = editor.addShape(
    polylineDraft({
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 0, z: 1 },
        { x: 5, y: 5 },
      ],
    })
  );
  gate = editor.addShape(gateDraft({ x: 20, y: 20 }));
  editor.setSelection([]);
  clearHistoryAndCaptureUpdatedAt();
  vi.advanceTimersByTime(1000);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const gateShape = () => {
  const shape = useEditor.getState().track.design.shapeById[gate];
  if (shape?.kind !== "gate") throw new Error();
  return shape;
};
const points = () => {
  const shape = useEditor.getState().track.design.shapeById[line];
  if (shape?.kind !== "polyline") throw new Error();
  return shape.points;
};

it("shows five tools at rest and opens the catalog and the view", () => {
  const shell = setup();
  for (const name of ["Undo", "Line", "Add obstacle", /^Track/, "View"])
    expect(button(name)).toBeTruthy();
  expect(screen.queryByText("Course")).toBeNull();
  click("Add obstacle");
  click("View");
  expect(shell.openCatalog).toHaveBeenCalledOnce();
  expect(shell.openView).toHaveBeenCalledOnce();
});

it("offers to draw a line when there is none", () => {
  act(() => useEditor.getState().removeShapes([line]));
  const shell = setup();
  click("Draw");
  expect(shell.startDrawing).toHaveBeenCalledOnce();
});

it("adds the menu and the 3D switch to the column in landscape", () => {
  const openMenu = vi.fn();
  const shell = setup({ side: true, openMenu });
  click("Menu");
  click("See in 3D");
  expect(openMenu).toHaveBeenCalledOnce();
  expect(shell.toggleView).toHaveBeenCalledOnce();
});

it("keeps the obstacle selected after undo and offers to redo", () => {
  setup();
  act(() => useEditor.getState().setSelection([gate]));
  fireEvent.keyDown(screen.getByRole("slider", { name: "Rotation" }), {
    key: "ArrowRight",
  });
  expect(gateShape().rotation).toBe(1);
  expectPastStatesCount(1);
  click("Undo");
  expect(gateShape().rotation).toBe(0);
  expect(useEditor.getState().session.selection).toEqual([gate]);
  expect(button("Redo")).toBeTruthy();
  click("Done");
  expect(button("Add obstacle")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Redo" })).toBeNull();
});

it("previews a rotation and stores it once", () => {
  setup();
  act(() => useEditor.getState().setSelection([gate]));
  const ruler = screen.getByRole("slider", { name: "Rotation" });
  const finger = { pointerId: 1, button: 0, isPrimary: true };
  fireEvent.pointerDown(ruler, { ...finger, clientX: 100 });
  fireEvent.pointerMove(ruler, { ...finger, clientX: 60 });
  fireEvent.pointerMove(ruler, { ...finger, clientX: 50 });
  expect(gateShape().rotation).toBe(0);
  expect(useEditor.getState().ui.liveShapePatches[gate]).toMatchObject({
    rotation: 10,
  });
  fireEvent.pointerUp(ruler, { ...finger, clientX: 50 });
  expect(gateShape().rotation).toBe(10);
  expect(useEditor.getState().ui.liveShapePatches[gate]).toBeUndefined();
  expectPastStatesCount(1);
});

it("drops a rotation when a second finger lands", () => {
  setup();
  act(() => useEditor.getState().setSelection([gate]));
  const ruler = screen.getByRole("slider", { name: "Rotation" });
  const finger = { pointerId: 1, button: 0, isPrimary: true };
  fireEvent.pointerDown(ruler, { ...finger, clientX: 100 });
  fireEvent.pointerMove(ruler, { ...finger, clientX: 50 });
  fireEvent.touchStart(ruler, { touches: [{}, {}] });
  fireEvent.pointerUp(ruler, { ...finger, clientX: 50 });
  expect(gateShape().rotation).toBe(0);
  expect(useEditor.getState().ui.liveShapePatches[gate]).toBeUndefined();
  expectPastStatesCount(0);
});

it("nudges the obstacle by the chosen step", () => {
  setup();
  act(() => useEditor.getState().setSelection([gate]));
  click("Nudge");
  click("Right");
  expect(gateShape().x).toBeCloseTo(20.1);
  pastHistory();
  click(/^Step size/);
  click("Up");
  expect(gateShape().y).toBeCloseTo(19);
});

it("does not edit a locked obstacle", () => {
  act(() => {
    useEditor.getState().updateShape(gate, { locked: true });
    useEditor.getState().setSelection([gate]);
  });
  setup();
  expect(button("Nudge").hasAttribute("disabled")).toBe(true);
  expect(button("Delete").hasAttribute("disabled")).toBe(true);
});

it("changes the height of a waypoint from the lap profile", () => {
  setup();
  act(() => {
    useEditor.getState().setSelection([line]);
    useEditor.getState().setVertexSelection({ shapeId: line, idx: 1 });
  });
  const profile = screen.getByRole("slider", { name: "Height of waypoint 2" });
  fireEvent.keyDown(profile, { key: "ArrowUp" });
  expect(points()[1].z).toBeCloseTo(1.1);
  expectPastStatesCount(1);
  fireEvent.keyDown(profile, { key: "ArrowRight" });
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(2);
  click("Undo");
  expect(points()[1].z).toBe(1);
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(2);
});

it("lets go of the waypoint when an obstacle is selected", () => {
  setup();
  act(() => {
    useEditor.getState().setSelection([line]);
    useEditor.getState().setVertexSelection({ shapeId: line, idx: 1 });
  });
  act(() => useEditor.getState().setSelection([gate]));
  expect(useEditor.getState().ui.vertexSelection).toBeNull();
});

it("only offers to finish a line that has two points", () => {
  const shell = setup();
  act(() => useEditor.getState().setActiveTool("polyline"));
  click("Cancel");
  expect(shell.cancelDrawing).toHaveBeenCalledOnce();
  act(() =>
    useEditor.getState().setDraftPath([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 5 },
    ])
  );
  expect(screen.getByText("3 points")).toBeTruthy();
  click("Close");
  expect(shell.finishDrawing).toHaveBeenLastCalledWith(true);
  click("Done");
  expect(shell.finishDrawing).toHaveBeenCalledTimes(2);
  act(() => {
    useEditor.getState().setDraftPath([]);
    useEditor.getState().setActiveTool("select");
  });
});

it("stops placing with Done", () => {
  setup();
  act(() => useEditor.getState().setActiveTool("gate"));
  expect(screen.getByRole("group", { name: "Recent obstacles" })).toBeTruthy();
  click("Done");
  expect(useEditor.getState().ui.activeTool).toBe("select");
});

it("leaves only the title of the sheet while something moves on the map", () => {
  setup();
  act(() => useEditor.getState().setSelection([gate]));
  act(() => {
    useMobileDock.getState().setCover({ bottom: 160, right: 0 });
    useMobileDock.getState().setMapDrag(true);
  });
  const dock = screen.getByRole("region", { name: "Track tools" });
  expect(dock.style.transform).toBe("translateY(140px)");
  act(() => useMobileDock.getState().setMapDrag(false));
  expect(dock.style.transform).toBe("");
});

it("offers both passes where the line crosses the same ladder twice", () => {
  const design = parseDesign(circuit);
  if (!design) throw new Error();
  act(() => {
    useEditor.getState().replaceDesign(design);
    useEditor.getState().setSelection(["race-line"]);
    useEditor.getState().setVertexSelection({ shapeId: "race-line", idx: 8 });
  });
  setup();
  const passes = screen.getByRole("group", { name: "Which pass" });
  const [first, second] = within(passes).getAllByRole("button");
  expect(first.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(second);
  const idx = useEditor.getState().ui.vertexSelection!.idx;
  expect(idx).not.toBe(8);
  const line = useEditor.getState().track.design.shapeById["race-line"];
  if (line.kind !== "polyline") throw new Error();
  expect(line.points[idx]).toMatchObject({
    x: line.points[8].x,
    y: line.points[8].y,
  });
});

it.each([
  ["follows a swipe", false],
  ["stays in place in landscape", true],
])("%s", (_name, side) => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }) as unknown as Animation);
  const original = Element.prototype.animate;
  Element.prototype.animate = animate;
  try {
    setup({ side });
    act(() => useEditor.getState().setSelection([gate]));
    const header = document.querySelector("[data-dock-header]")!;
    const at = (clientY: number) => ({
      isPrimary: true,
      pointerId: 1,
      clientY,
    });
    fireEvent.pointerDown(header, at(100));
    fireEvent.pointerMove(header, at(112));
    expect(animate.mock.calls.length > 0).toBe(!side);
  } finally {
    Element.prototype.animate = original;
  }
});
