// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WaypointEditor } from "@/components/canvas/editor/WaypointEditor";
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

function setup(idx = 1, mobile = false, withLadder = false) {
  const editor = resetEditorStore();
  const id = editor.addShape(
    polylineDraft({
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 0, z: 1.3 },
        { x: 5, y: 5 },
      ],
    })
  );
  if (withLadder)
    editor.addShape({
      kind: "ladder",
      x: 5,
      y: 0,
      width: 1.5,
      height: 4.5,
      rungs: 3,
      rotation: 0,
    });
  editor.setSelection([id]);
  editor.setVertexSelection({ shapeId: id, idx });
  editor.clearHistory();
  vi.advanceTimersByTime(1000);
  function Editor() {
    const path = useEditor((s) => s.track.design.shapeById[id]);
    const live = useEditor((s) => s.ui.liveShapePatches[id]);
    if (path.kind !== "polyline") throw new Error();
    return (
      <WaypointEditor
        path={
          live?.kind === "polyline" && live.points
            ? { ...path, points: live.points }
            : path
        }
        idx={idx}
        mobile={mobile}
        anchor={{ x: 250, y: 150, width: 650, height: 600 }}
        pixelsPerMeter={10}
        panBy={vi.fn()}
      />
    );
  }
  render(<Editor />);
  return () => {
    const line = useEditor.getState().track.design.shapeById[id];
    if (line.kind !== "polyline") throw new Error();
    return line.points[idx];
  };
}
function drag(target: HTMLElement, x: number, y: number) {
  vi.advanceTimersByTime(10);
  const pos = { pointerId: 1, button: 0, clientX: 0, clientY: 0 };
  fireEvent.pointerDown(target, pos);
  for (const factor of [0.25, 0.5, 1])
    fireEvent.pointerMove(target, {
      ...pos,
      clientX: x * factor,
      clientY: y * factor,
    });
  fireEvent.pointerUp(target, { ...pos, clientX: x, clientY: y });
}

it("reshapes both legs while preserving the waypoint with one history entry per grip drag", () => {
  const point = setup();
  const handle = screen.getByRole("button", { name: /Adjust curve/ });
  drag(handle, 20, 20);
  expect(point().flowGrip).toBeGreaterThan(1);
  expect(point().flow).toHaveLength(70);
  expectPastStatesCount(1);
  drag(handle, -20, -20);
  expect(point().turnRadius).toBeUndefined();
  expect(point()).toMatchObject({ x: 5, y: 0, z: 1.3 });
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(1);
  expectPastStatesCount(2);
});
it("previews a scrub and commits only once per label", () => {
  const point = setup();
  drag(screen.getByText("Height"), 40, 0);
  expect(point().z).toBe(2.3);
  expectPastStatesCount(1);
  drag(screen.getByText("Radius"), 40, 0);
  expect(point().turnRadius).toBeGreaterThan(1);
  expectPastStatesCount(2);
});
it("keeps the requested value, explains the limit and cancels typing with Escape", () => {
  const point = setup();
  const input = screen.getByRole("textbox", { name: "Radius" });
  input.focus();
  fireEvent.change(input, { target: { value: "6" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(point().turnRadius).toBe(6);
  expect(screen.getByText("R 5.0 of 6.0 m")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("Only 5.0 m fits");
  input.focus();
  fireEvent.change(input, { target: { value: "Auto" } });
  fireEvent.keyDown(input, { key: "Escape" });
  expect(point().turnRadius).toBe(6);
  expectPastStatesCount(1);
});
it("keeps Radius in the phone bar on endpoints and explains the disabled control", () => {
  setup(0, true);
  expect(
    screen.getByRole("textbox", { name: "Radius" }).hasAttribute("disabled")
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /no outgoing leg/ }));
  expect(screen.getByRole("tooltip")).toBeTruthy();
  expect(screen.queryByText("Waypoint 1")).toBeNull();
});
it("shows live height changes and rolls back an interrupted scrub", () => {
  const point = setup();
  const label = screen.getByText("Height");
  const input = screen.getByRole("textbox", {
    name: "Height",
  }) as HTMLInputElement;
  fireEvent.pointerDown(label, { pointerId: 2, button: 0, clientX: 0 });
  fireEvent.pointerMove(label, { pointerId: 2, clientX: 40 });
  expect(input.value).toBe("2.3");
  expect(point().z).toBe(1.3);
  fireEvent.pointerCancel(label, { pointerId: 2 });
  expect(input.value).toBe("1.3");
  expectPastStatesCount(0);
});

it("shows the live touch value clear of the finger and cancels a scrub on pinch", () => {
  const point = setup(1, true);
  const height = screen.getByText("Height");
  expect(
    screen.getByRole("textbox", { name: "Height" }).getAttribute("inputmode")
  ).toBe("decimal");
  const finger = {
    button: 0,
    pointerId: 1,
    isPrimary: true,
    pointerType: "touch",
    clientX: 140,
    clientY: 480,
  };
  fireEvent.pointerDown(height, finger);
  fireEvent.pointerMove(height, { ...finger, clientX: 180 });
  expect(screen.getByText("Height 2.3 m").style.top).toBe("420px");
  fireEvent.touchStart(height, { touches: [{}, {}] });
  fireEvent.pointerUp(height, finger);
  expect(screen.queryByText("Height 2.3 m")).toBeNull();
  expect(point().z).toBe(1.3);
  expectPastStatesCount(0);
});
it("rolls back a curve grip when a second finger takes over", () => {
  const point = setup(1, true);
  const grip = screen.getByRole("button", { name: /Adjust curve/ });
  const finger = {
    button: 0,
    pointerId: 1,
    isPrimary: true,
    pointerType: "touch",
    clientX: 40,
    clientY: 45,
  };
  fireEvent.pointerDown(grip, finger);
  fireEvent.pointerMove(grip, { ...finger, clientX: 80, clientY: 65 });
  expect(screen.getByText(/Auto +R /).style.top).toBe("125px");
  fireEvent.touchStart(grip, { touches: [{}, {}] });
  fireEvent.pointerUp(grip, finger);
  expect(point().flowGrip).toBeUndefined();
  expectPastStatesCount(0);
});

it.each([false, true])(
  "links an existing point and adjusts its height from the ladder sill (mobile %s)",
  (mobile) => {
    const point = setup(1, mobile, true);
    fireEvent.click(screen.getByRole("button", { name: "Link to Ladder" }));
    expect(point().passage).toMatchObject({
      mode: "opening",
      aboveSill: 0.3,
      level: 1,
    });
    fireEvent.click(screen.getByRole("button", { name: "Top" }));
    expect(point().z).toBeCloseTo(3);
    fireEvent.click(
      screen.getByRole("button", { name: "Increase Above lower edge" })
    );
    expect(point().z).toBeCloseTo(3.1);
    fireEvent.click(screen.getByRole("button", { name: "Detach" }));
    expect(point().passage).toBeUndefined();
    expect(point().z).toBeCloseTo(3.1);
  }
);
