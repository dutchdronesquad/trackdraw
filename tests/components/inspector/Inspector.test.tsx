// @vitest-environment happy-dom

import { setMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as preflight from "@/lib/track/preflight";
import * as profile from "@/lib/track/race-line-profile";
import Inspector from "@/components/inspector/Inspector";
import { TooltipProvider } from "@/components/AppTooltip";
import { useEditor } from "@/store/editor";
import {
  flagDraft,
  gateDraft,
  polylineDraft,
  resetEditorStore,
} from "../../helpers/editor-store";

vi.mock("@/components/inspector/ElevationChart", () => ({
  default: () => <div data-testid="elevation-chart" />,
}));

vi.mock("@/components/editor/SaveAsPresetDialog", () => ({
  SaveAsPresetDialog: () => null,
}));

describe("Inspector tab switching", () => {
  const renderInspector = () =>
    render(
      <TooltipProvider delayDuration={0}>
        <Inspector mobileInline />
      </TooltipProvider>
    );

  beforeEach(() => {
    resetEditorStore();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      })
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("locks only venue dimensions and restores the previous field in one undo step", () => {
    const editor = useEditor.getState();
    editor.updateField({ width: 33, height: 14, ceilingHeight: 5 });
    editor.addShape(gateDraft());
    editor.setSelection([]);
    const current = () => useEditor.getState().track.design;
    const shapes = current().shapeById;
    vi.advanceTimersByTime(10);
    setMeasurementUnitSystem("metric");
    editor.setLocation("alkmaar");
    renderInspector();
    expect(current().field).toMatchObject({
      width: 46,
      height: 42,
      ceilingHeight: 11,
    });
    expect(current().shapeById).toBe(shapes);
    expect(
      screen.getByRole("button", { name: "Sportpaleis Alkmaar" })
    ).toBeTruthy();
    for (const size of ["46", "42", "11"])
      expect(screen.getByText(size)).toBeTruthy();
    expect(screen.queryByDisplayValue("46")).toBeNull();
    act(() => useEditor.temporal.getState().undo());
    expect(current().field).toMatchObject({
      width: 33,
      height: 14,
      ceilingHeight: 5,
    });
    expect(current().location).toBeUndefined();
  });

  it("resizes the measured court without moving or scaling obstacles", () => {
    const editor = useEditor.getState();
    editor.addShape(gateDraft());
    editor.setSelection([]);
    const design = () => useEditor.getState().track.design;
    const shapes = design().shapeById;
    renderInspector();
    const originalLength = design().field.height;
    const input = screen.getByRole("textbox", { name: /^Length \(/ });
    for (const value of ["4,2 m", "-1", "0"]) {
      vi.advanceTimersByTime(10);
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
      expect(design().field.height).toBe(4.2);
    }
    expect(design().shapeById).toBe(shapes);
    act(() => useEditor.temporal.getState().undo());
    expect(design().field.height).toBe(originalLength);
  });

  it("records setting and clearing an indoor ceiling as single undo steps", () => {
    renderInspector();
    const input = screen.getByPlaceholderText("Unlimited");
    const enter = (value: string) => {
      vi.advanceTimersByTime(10);
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    };
    const ceiling = () => useEditor.getState().track.design.field.ceilingHeight;
    enter("8,5 m");
    expect(ceiling()).toBe(8.5);
    act(() => useEditor.temporal.getState().undo());
    expect(ceiling()).toBeUndefined();
    act(() => useEditor.temporal.getState().redo());
    expect(ceiling()).toBe(8.5);
    enter("");
    expect(ceiling()).toBeUndefined();
    act(() => useEditor.temporal.getState().undo());
    expect(ceiling()).toBe(8.5);
  });

  it("keeps the rail keyboard accessible and restores the filtered desktop panel", () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      ...window.matchMedia(""),
      matches: true,
    });
    const editor = useEditor.getState();
    const ids = Array.from({ length: 10 }, (_, i) =>
      editor.addShape(gateDraft({ name: "North " + i }))
    );
    editor.setSelection([]);
    const toggle = vi.fn();
    const panel = (collapsed: boolean) => (
      <TooltipProvider>
        <Inspector collapsed={collapsed} onToggleInspector={toggle} />
      </TooltipProvider>
    );
    const { rerender } = render(panel(false));
    const project = screen.getByRole("button", { name: "Project" });
    const layout = screen.getByRole("button", { name: "Layout" });
    fireEvent.keyDown(project, { key: "ArrowDown" });
    expect(document.activeElement).toBe(layout);
    fireEvent.click(layout);
    fireEvent.change(screen.getByPlaceholderText("Filter items"), {
      target: { value: "North 4" },
    });
    const viewport = () =>
      screen
        .getByPlaceholderText("Filter items")
        .closest<HTMLElement>("[data-radix-scroll-area-viewport]")!;
    expect(screen.getByText("North 4").closest(".overflow-y-auto")).toBeNull();
    viewport().scrollTop = 140;
    act(() => editor.setSelection([ids[4]]));
    fireEvent.click(screen.getByRole("button", { name: "Back to Layout" }));
    expect(document.activeElement).toBe(layout);
    expect(viewport().scrollTop).toBe(140);
    fireEvent.click(layout);
    expect(toggle).toHaveBeenCalledOnce();
    rerender(panel(true));
    expect(screen.queryByDisplayValue("North 4")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand inspector" }));
    expect(toggle).toHaveBeenCalledTimes(2);
    rerender(panel(false));
    expect(screen.getByDisplayValue("North 4")).toBeTruthy();
  });

  it("groups generation with Continue and resumes the selected line", () => {
    const editor = useEditor.getState();
    editor.addShape(gateDraft());
    const path = editor.addShape(polylineDraft({ closed: true }));
    editor.setSelection([path]);
    vi.mocked(window.matchMedia).mockReturnValue({
      ...window.matchMedia(""),
      matches: true,
    });
    const resume = vi.fn();
    render(
      <TooltipProvider>
        <Inspector onResumeSelectedPath={resume} onToggleInspector={vi.fn()} />
      </TooltipProvider>
    );
    const button = screen.getByRole("button", { name: "Continue" });
    expect(button.nextElementSibling).toBe(
      screen.getByRole("button", { name: "Suggest a new route" })
    );
    fireEvent.click(button);
    expect(resume).toHaveBeenCalledWith(path);
  });

  it("does not compute a hidden profile or preflight when editing with the rail collapsed", () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      ...window.matchMedia(""),
      matches: true,
    });
    const editor = useEditor.getState();
    const flag = editor.addShape(flagDraft());
    const path = editor.addShape(polylineDraft());
    editor.setSelection([path]);
    const chart = vi.spyOn(profile, "getRaceLineProfile");
    const report = vi.spyOn(preflight, "getTrackPreflightReport");
    const toggle = vi.fn();
    const panel = (collapsed: boolean) => (
      <TooltipProvider>
        <Inspector collapsed={collapsed} onToggleInspector={toggle} />
      </TooltipProvider>
    );
    const { rerender } = render(panel(false));
    expect(chart).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Layout" }));
    expect(report).not.toHaveBeenCalled();
    rerender(panel(true));
    chart.mockClear();
    report.mockClear();
    for (let i = 0; i < 20; i++)
      act(() => {
        editor.setLiveShapePatch(flag, { x: i });
        editor.updateShape(flag, { y: i });
      });
    expect(chart).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
    chart.mockRestore();
    report.mockRestore();
  });
  it("unmounts the panel while collapsed and restores the filtered tab", () => {
    const s = useEditor.getState();
    for (let i = 0; i < 10; i++) s.addShape(gateDraft({ name: "Gate " + i }));
    s.setSelection([]);
    const panel = (collapsed: boolean) => (
      <TooltipProvider>
        <Inspector collapsed={collapsed} />
      </TooltipProvider>
    );
    const { rerender } = render(panel(false));
    fireEvent.click(screen.getByRole("tab", { name: "Layout" }));
    fireEvent.change(screen.getByPlaceholderText("Filter items"), {
      target: { value: "Gate 4" },
    });
    rerender(panel(true));
    expect(screen.queryByRole("tabpanel")).toBeNull();
    rerender(panel(false));
    expect(screen.getByDisplayValue("Gate 4")).toBeTruthy();
  });

  it("replaces the tabs for objects and restores Layout including its search", () => {
    const s = useEditor.getState();
    const ids = Array.from({ length: 10 }, (_, i) =>
      s.addShape(gateDraft({ name: "North " + i }))
    );
    s.setSelection([]);
    renderInspector();
    fireEvent.click(screen.getByRole("tab", { name: "Layout" }));
    fireEvent.change(screen.getByPlaceholderText("Filter items"), {
      target: { value: "North 4" },
    });
    act(() => s.setSelection([ids[4]]));
    expect(screen.queryByRole("tablist")).toBeNull();
    act(() => s.setSelection([ids[2]]));
    fireEvent.click(screen.getByRole("button", { name: "Back to Layout" }));
    expect(screen.getByDisplayValue("North 4")).toBeTruthy();
    expect(useEditor.getState().session.selection).toEqual([]);
    expect(document.activeElement).toBe(
      screen.getByRole("tab", { name: "Layout" })
    );
  });

  it("returns to the selected secondary line and keeps keyboard navigation available", () => {
    const s = useEditor.getState();
    const gateId = s.addShape(gateDraft());
    s.addShape(polylineDraft());
    const id = s.addShape(polylineDraft({ name: "Alternate" }));
    s.setSelection([]);
    renderInspector();
    const layout = screen.getByRole("tab", { name: "Layout" });
    fireEvent.keyDown(layout, { key: "ArrowRight" });
    expect(document.activeElement).toBe(
      screen.getByRole("tab", { name: "Race Line" })
    );
    act(() => s.setSelection([id]));
    act(() => s.setSelection([gateId]));
    fireEvent.click(screen.getByRole("button", { name: "Back to Race Line" }));
    expect(useEditor.getState().session.selection).toEqual([id]);
    expect(
      screen
        .getByRole("tab", { name: "Race Line" })
        .getAttribute("aria-selected")
    ).toBe("true");
  });

  it("opens the correct waypoint when a line visits an obstacle twice", () => {
    const s = useEditor.getState();
    const obstacleId = s.addShape(gateDraft());
    const passage = {
      obstacleId,
      mode: "through" as const,
      heading: 0,
      pitch: 0,
      reverse: false,
      clearance: 1,
    };
    const shapeId = s.addShape(
      polylineDraft({
        points: [
          { x: 0, y: 0, z: 1, passage },
          { x: 4, y: 4, z: 1 },
          { x: 0, y: 0, z: 1, passage },
        ],
      })
    );
    s.setSelection([obstacleId]);
    renderInspector();
    fireEvent.click(
      screen.getByRole("button", { name: /Race Line · Waypoint 3/ })
    );
    expect(useEditor.getState().session.selection).toEqual([shapeId]);
    expect(useEditor.getState().ui.vertexSelection).toEqual({
      shapeId,
      idx: 2,
    });
  });

  it("steps through an open line without wrapping and follows profile selection", () => {
    const s = useEditor.getState();
    const shapeId = s.addShape(polylineDraft());
    s.setSelection([shapeId]);
    renderInspector();
    const prev = screen.getByRole("button", { name: "Previous waypoint" });
    const next = screen.getByRole("button", { name: "Next waypoint" });
    expect(screen.queryByText("Waypoints")).toBeNull();
    expect(screen.queryByText("On this route")).toBeNull();
    fireEvent.click(next);
    expect(prev.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Waypoint 1 of 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Point 2 height/ }));
    expect(next.hasAttribute("disabled")).toBe(true);
    fireEvent.click(prev);
    expect(useEditor.getState().ui.vertexSelection).toEqual({
      shapeId,
      idx: 0,
    });
  });

  it("wraps at both ends of a closed line without editing locked points", () => {
    const s = useEditor.getState();
    const shapeId = s.addShape(
      polylineDraft({
        closed: true,
        locked: true,
        points: [
          { x: 0, y: 0 },
          { x: 4, y: 0 },
          { x: 4, y: 4 },
        ],
      })
    );
    s.setSelection([shapeId]);
    renderInspector();
    const prev = screen.getByRole("button", { name: "Previous waypoint" });
    const next = screen.getByRole("button", { name: "Next waypoint" });
    fireEvent.click(prev);
    expect(screen.getByText("Waypoint 3 of 3")).toBeTruthy();
    fireEvent.click(next);
    expect(screen.getByText("Waypoint 1 of 3")).toBeTruthy();
    fireEvent.click(prev);
    expect(screen.getByText("Waypoint 3 of 3")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove point" })).toBeNull();
  });

  it("shows a Race Line tab on an empty design and leaves a draft intact", () => {
    const s = useEditor.getState();
    renderInspector();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    act(() => {
      s.setActiveTool("polyline");
      s.setDraftPath([{ x: 1, y: 2 }]);
    });
    expect(screen.getByText(/Place waypoints/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Project" }));
    fireEvent.click(screen.getByRole("tab", { name: "Race Line" }));
    expect(useEditor.getState().ui.draftPath).toHaveLength(1);
  });

  it("exposes arrange actions for compatible multi-selections", () => {
    const firstId = useEditor.getState().addShape(gateDraft({ x: 1 }));
    const secondId = useEditor.getState().addShape(flagDraft({ x: 5 }));
    act(() => useEditor.getState().setSelection([firstId, secondId]));

    renderInspector();

    fireEvent.click(
      screen.getByRole("button", { name: "Align horizontal centers" })
    );
    expect(useEditor.getState().track.design.shapeById[firstId]?.x).toBe(3);
    expect(useEditor.getState().track.design.shapeById[secondId]?.x).toBe(3);
    expect(
      screen.getByRole("button", { name: "Space evenly horizontally" })
    ).toHaveProperty("disabled", true);
  });

  it("does not expose arrange actions for path-only selections", () => {
    const firstId = useEditor.getState().addShape(polylineDraft());
    const secondId = useEditor.getState().addShape(
      polylineDraft({
        points: [
          { x: 2, y: 0 },
          { x: 6, y: 0 },
        ],
      })
    );
    act(() => useEditor.getState().setSelection([firstId, secondId]));

    renderInspector();

    expect(
      screen.queryByRole("button", { name: "Align horizontal centers" })
    ).toBeNull();
  });
});
