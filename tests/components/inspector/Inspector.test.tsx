// @vitest-environment happy-dom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MobileRouteControls } from "@/components/inspector/views/polyline/mobile-route-controls";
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

  it("pins each pass to its own editable waypoint and records one undo per height", () => {
    const editor = useEditor.getState();
    editor.addShape({ ...gateDraft(), x: 4, y: 0 });
    const id = editor.addShape(
      polylineDraft({
        points: [
          { x: 0, y: 0 },
          { x: 4, y: 0, z: 3.8 },
          { x: 9, y: 0 },
          { x: 4, y: 0, z: 0 },
          { x: 0, y: 0 },
        ],
      })
    );
    editor.setSelection([id]);
    editor.clearHistory();
    const pin = document.createElement("div");
    document.body.append(pin);
    const { unmount } = render(
      <TooltipProvider delayDuration={0}>
        <MobileRouteControls.Provider
          value={{ pin, body: { current: null }, saved: { current: null } }}
        >
          <Inspector mobileInline />
        </MobileRouteControls.Provider>
      </TooltipProvider>
    );
    for (const [pass, n, height] of [
      [1, 2, "4.2"],
      [2, 4, "1.1"],
    ] as const) {
      fireEvent.click(
        screen.getByRole("button", {
          name: new RegExp("Pass " + pass + " of 2"),
        })
      );
      expect(useEditor.getState().ui.vertexSelection).toEqual({
        shapeId: id,
        idx: n - 1,
      });
      const field = screen.getByRole("textbox", {
        name: "Point " + n + " height",
      });
      expect(pin.contains(field)).toBe(true);
      vi.advanceTimersByTime(1000);
      field.focus();
      fireEvent.change(field, { target: { value: height + " m" } });
      fireEvent.keyDown(field, { key: "Enter" });
      expect(useEditor.temporal.getState().pastStates).toHaveLength(pass);
    }
    const heights = () => {
      const path = useEditor.getState().track.design.shapeById[id];
      if (path.kind !== "polyline") throw new Error();
      return [path.points[1].z, path.points[3].z];
    };
    expect(heights()).toEqual([4.2, 1.1]);
    act(() => useEditor.temporal.getState().undo());
    expect(heights()).toEqual([4.2, 0]);
    unmount();
    pin.remove();
  });

  it("returns to the selection tab when a selected track item is clicked again", () => {
    const gateId = useEditor.getState().addShape(gateDraft());
    act(() => {
      useEditor.getState().setSelection([gateId]);
    });

    renderInspector();

    fireEvent.click(screen.getByRole("tab", { name: "Layout" }));
    expect(
      screen.getByRole("tab", { name: "Layout" }).getAttribute("aria-selected")
    ).toBe("true");

    act(() => {
      useEditor.getState().setSelection([gateId]);
    });

    expect(
      screen
        .getByRole("tab", { name: "Selection" })
        .getAttribute("aria-selected")
    ).toBe("true");
  });

  it("moves between available tabs with arrow keys", () => {
    const gateId = useEditor.getState().addShape(gateDraft());
    act(() => {
      useEditor.getState().setSelection([gateId]);
    });
    renderInspector();

    const layoutTab = screen.getByRole("tab", { name: "Layout" });
    const selectionTab = screen.getByRole("tab", { name: "Selection" });

    selectionTab.focus();
    fireEvent.keyDown(selectionTab, { key: "ArrowLeft" });

    expect(layoutTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(layoutTab);
    expect(layoutTab.tabIndex).toBe(0);
    expect(selectionTab.tabIndex).toBe(-1);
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
