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

function setup(idx = 1, mobile = false, crossing = false, closed = false) {
  const editor = resetEditorStore();
  const id = editor.addShape(
    polylineDraft({
      closed,
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 0, z: 1.3 },
        { x: 5, y: 5 },
        ...(crossing
          ? [
              { x: 5, y: 0, z: 3.8 },
              { x: 7, y: 1 },
            ]
          : []),
      ],
    })
  );
  editor.setSelection([id]);
  editor.setVertexSelection({ shapeId: id, idx });
  editor.clearHistory();
  vi.advanceTimersByTime(1000);
  function Editor() {
    const path = useEditor((s) => s.track.design.shapeById[id]);
    const selected = useEditor((s) => s.ui.vertexSelection);
    const live = useEditor((s) => s.ui.liveShapePatches[id]);
    if (!selected) return null;
    if (path.kind !== "polyline") throw new Error();
    return (
      <WaypointEditor
        path={
          live?.kind === "polyline" && live.points
            ? { ...path, points: live.points }
            : path
        }
        idx={selected.idx}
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
    screen
      .getByRole("button", { name: /Radius/ })
      .getAttribute("aria-disabled") === "true"
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Radius/ }));
  expect(screen.getByRole("tooltip").textContent).toContain("no outgoing leg");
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

it("closes mobile point controls without modifying the line", () => {
  const point = setup(1, true);
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(useEditor.getState().ui.vertexSelection).toBeNull();
  expect(point()).toMatchObject({ x: 5, y: 0, z: 1.3 });
  expectPastStatesCount(0);
});

it("steps height without opening the keyboard and returns to the point", () => {
  const point = setup(1, true);
  const tap = (name: RegExp) =>
    fireEvent.click(screen.getByRole("button", { name }));
  expect(screen.queryByRole("textbox")).toBeNull();
  tap(/Height/);
  tap(/Raise point/);
  expect(point().z).toBe(1.4);
  tap(/Lower point/);
  expect(point().z).toBe(1.3);
  tap(/Back to point controls/);
  tap(/Radius/);
  tap(/Increase radius/);
  expect(point().turnRadius).toBeGreaterThan(0);
  tap(/^Auto$/);
  expect(point().turnRadius).toBeUndefined();
});

it("switches between coincident mobile waypoints without editing the route", () => {
  const point = setup(1, true, true);
  expect(
    screen
      .getByRole("button", { name: /From waypoint 2 to waypoint 3/ })
      .getAttribute("aria-pressed")
  ).toBe("true");
  fireEvent.click(
    screen.getByRole("button", { name: /From waypoint 4 to waypoint 5/ })
  );
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(3);
  fireEvent.click(
    screen.getByRole("button", { name: "Cancel passage selection" })
  );
  expect(useEditor.getState().ui.vertexSelection).toBeNull();
  expect(point()).toMatchObject({ x: 5, y: 0, z: 1.3 });
  expectPastStatesCount(0);
});

it("commits one height before navigating, keeps focus and rejects invalid input", () => {
  const point = setup(1, true);
  fireEvent.click(screen.getByRole("button", { name: /Height/ }));
  const input = screen.getByRole("textbox", {
    name: "Height",
  }) as HTMLInputElement;
  input.focus();
  fireEvent.change(input, { target: { value: "2,5" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(point().z).toBe(2.5);
  expectPastStatesCount(1);
  expect(screen.getByText("3 of 3")).toBeTruthy();
  expect(input.value).toBe("0.0");
  expect(document.activeElement).toBe(input);
  expect(
    screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")
  ).toBe(true);
  fireEvent.change(input, { target: { value: "oops" } });
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(2);
  fireEvent.keyDown(input, { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(input.value).toBe("2.5");
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(
    screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")
  ).toBe(true);
  expectPastStatesCount(1);
});

it("wraps in both directions on a closed line without adding undo entries", () => {
  setup(0, true, false, true);
  fireEvent.click(screen.getByRole("button", { name: /Height/ }));
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(screen.getByText("3 of 3")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("1 of 3")).toBeTruthy();
  expectPastStatesCount(0);
});

it("clears the waypoint controls when the last point is removed", () => {
  setup(1, true);
  fireEvent.click(screen.getByRole("button", { name: /Height/ }));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Back to point controls" })
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete point" }));
  expect(useEditor.getState().ui.vertexSelection).toBeNull();
  expect(screen.queryByRole("button", { name: /Height/ })).toBeNull();
  expectPastStatesCount(1);
});

it("follows passage selection and height edits, then collapses without losing the point", () => {
  setup(1, true, true, true);
  const tap = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole("button", { name }));
  const chart = () =>
    screen.queryByRole("group", { name: "Elevation profile chart" });
  expect(chart()).toBeNull();
  tap("Elevation Profile");
  expect(chart()?.textContent).toContain("Waypoint 2 · 1.3 m");
  tap(/From waypoint 4 to waypoint 5/);
  expect(chart()?.textContent).toContain("Waypoint 4 · 3.8 m");
  tap(/Height/);
  tap("Raise point");
  expect(chart()?.textContent).toContain("Waypoint 4 · 3.9 m");
  tap(/Select waypoint 5 in elevation profile/);
  tap(/Select waypoint 1 in elevation profile/);
  expect(chart()?.textContent).toContain("Waypoint 1 · 0.0 m");
  tap("Elevation Profile");
  expect(chart()).toBeNull();
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(0);
  expectPastStatesCount(1);
});

it("uses the current height draft before moving from the compact profile", () => {
  const point = setup(1, true);
  const tap = (name: RegExp) =>
    fireEvent.click(screen.getByRole("button", { name }));
  tap(/Height/);
  tap(/Elevation Profile/);
  const input = screen.getByRole("textbox", { name: "Height" });
  fireEvent.change(input, { target: { value: "invalid" } });
  tap(/Select waypoint 3 in elevation profile/);
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(1);
  fireEvent.change(input, { target: { value: "2.4" } });
  tap(/Select waypoint 3 in elevation profile/);
  expect(point().z).toBe(2.4);
  expect(useEditor.getState().ui.vertexSelection?.idx).toBe(2);
  expectPastStatesCount(1);
});
