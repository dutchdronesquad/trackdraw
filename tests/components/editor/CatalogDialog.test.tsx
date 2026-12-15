// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogDialog } from "@/components/editor/CatalogDialog";
import { TooltipProvider } from "@/components/AppTooltip";
import { RecentPlacements } from "@/components/editor/RecentPlacements";
import { ElementPlacementControl } from "@/components/editor/ElementPlacementControl";
import { usePlacementHistory } from "@/store/placement-history";
import { useEditor } from "@/store/editor";
import {
  MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID,
  TRACKDRAW_CONE_ELEMENT_ID,
} from "@/lib/track/elements/catalog";

function dialog() {
  const onSelect = vi.fn();
  const onOpenChange = vi.fn();
  const trigger = document.createElement("button");
  document.body.append(trigger);
  const result = render(
    <CatalogDialog
      open
      onOpenChange={onOpenChange}
      onSelect={onSelect}
      returnFocusRef={{ current: trigger }}
    />
  );
  return { onSelect, onOpenChange, trigger, ...result };
}
afterEach(() => {
  cleanup();
  usePlacementHistory.setState({ recent: [] });
  document.body.innerHTML = "";
});
describe("Studio catalog", () => {
  it("closes on Escape without passing the key to canvas actions", () => {
    const { onOpenChange } = dialog();
    const canvasKey = vi.fn();
    window.addEventListener("keydown", canvasKey);
    try {
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(canvasKey).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", canvasKey);
    }
  });

  it("browses the same MultiGP identity by type, collection and search", async () => {
    const user = userEvent.setup();
    const { onSelect, onOpenChange } = dialog();
    await user.click(screen.getByRole("tab", { name: "Collection" }));
    await user.click(screen.getByRole("button", { name: "MultiGP" }));
    await user.type(screen.getByRole("textbox"), "5x5 gate");
    const gate = screen.getByRole("button", { name: /MultiGP Standard Gate/ });
    await user.click(gate);
    expect(onSelect).toHaveBeenCalledWith(
      "gate",
      MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
  it("focuses search, navigates results and isolates canvas keyboard shortcuts", async () => {
    const user = userEvent.setup();
    const props = dialog();
    const search = screen.getByRole("textbox");
    await waitFor(() => expect(document.activeElement).toBe(search));
    await user.type(search, "cone");
    const canvasKey = vi.fn();
    window.addEventListener("keydown", canvasKey);
    try {
      fireEvent.keyDown(search, { key: "ArrowDown" });
      const cone = screen.getByRole("button", { name: /Cone TrackDraw/ });
      expect(document.activeElement).toBe(cone);
      fireEvent.keyDown(cone, { key: "g" });
      expect(canvasKey).not.toHaveBeenCalled();
      await user.keyboard("{Enter}");
      expect(props.onSelect).toHaveBeenCalledWith(
        "cone",
        TRACKDRAW_CONE_ELEMENT_ID
      );
      fireEvent.keyDown(cone, { key: "/" });
      expect(document.activeElement).toBe(search);
    } finally {
      window.removeEventListener("keydown", canvasKey);
    }
    props.unmount();
    await waitFor(() => expect(document.activeElement).toBe(props.trigger));
  });
  it("shows no future concepts and supports empty search", async () => {
    const user = userEvent.setup();
    dialog();
    await user.type(screen.getByRole("textbox"), "gym bench");
    expect(screen.getByText(/No matching items/)).toBeTruthy();
  });
  it("rearms a recent exact variant without changing the design or history", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    usePlacementHistory
      .getState()
      .remember(MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID);
    const design = useEditor.getState().track.design;
    render(
      <TooltipProvider>
        <RecentPlacements onSelect={onSelect} collapsed />
      </TooltipProvider>
    );
    await user.click(
      screen.getByRole("button", { name: /MultiGP Standard Gate/ })
    );
    expect(onSelect).toHaveBeenCalledWith(
      "gate",
      MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
    );
    expect(useEditor.getState().track.design).toBe(design);
  });
  it("cancels a single-entry armed tool without modifying placed items", async () => {
    const user = userEvent.setup();
    useEditor.getState().setActiveTool("cone");
    const design = useEditor.getState().track.design;
    render(<ElementPlacementControl />);
    expect(screen.getByRole("status").textContent).toContain("Cone");
    await user.click(screen.getByRole("button", { name: "Cancel placement" }));
    expect(useEditor.getState().ui.activeTool).toBe("select");
    expect(useEditor.getState().track.design).toBe(design);
  });
});
