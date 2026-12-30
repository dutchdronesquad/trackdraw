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
import { MobileCatalog } from "@/components/editor/mobile/MobileCatalog";
import { CatalogCollectionFilter } from "@/components/editor/CatalogCollectionFilter";
import { ElementPlacementControl } from "@/components/editor/ElementPlacementControl";
import { usePlacementHistory } from "@/store/placement-history";
import { useEditor } from "@/store/editor";
import {
  MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID,
  MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID,
  MULTIGP_CORNER_FLAG_ELEMENT_ID,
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
    await user.click(screen.getByRole("button", { name: /^MultiGP/ }));
    expect(
      screen
        .getByRole("button", { name: /^MultiGP/ })
        .getAttribute("aria-pressed")
    ).toBe("true");
    await user.click(screen.getByRole("button", { name: /^Gates/ }));
    await user.type(screen.getByRole("textbox"), "5x5");
    const gate = screen.getByRole("button", { name: /^Standard Gate 5x5/ });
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
      const cone = screen.getByRole("button", { name: /^Cone(?!s)/ });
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
  it("groups types in the design order and marks the armed entry", async () => {
    const user = userEvent.setup();
    useEditor
      .getState()
      .setActivePlacementElementId(
        "gate",
        MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
      );
    useEditor.getState().setActiveTool("gate");
    dialog();
    const nav = screen.getByRole("navigation", { name: "Types" });
    expect(
      [...nav.querySelectorAll("button")].map((button) =>
        button.textContent?.replace(/\d+$/, "")
      )
    ).toEqual([
      "All items",
      "Gates",
      "Ladders",
      "Towers",
      "Dive gates",
      "Tunnels",
      "Barriers",
      "Flags",
      "Cones",
      "Start & labels",
    ]);
    expect(screen.getByText("Race obstacles")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^Gates/ }));
    const armed = screen.getByRole("button", {
      name: /^Standard Gate 5x5/,
    });
    expect(armed.getAttribute("aria-pressed")).toBe("true");
    useEditor.getState().setActiveTool("select");
  });
  it("re-arms the last placed exact variant from mobile Tools without changing the design", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    usePlacementHistory
      .getState()
      .remember(MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID);
    const design = useEditor.getState().track.design;
    render(
      <MobileCatalog
        activeTool="select"
        onSelectPlacementElement={onSelect}
        onSelectTool={vi.fn()}
      />
    );
    expect(screen.getByText("Last placed, MultiGP")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^Again/ }));
    expect(onSelect).toHaveBeenCalledWith(
      "gate",
      MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
    );
    expect(useEditor.getState().track.design).toBe(design);
  });
  it("keeps the dialog size fixed and offers a way out of an empty result", async () => {
    const user = userEvent.setup();
    dialog();
    const panel = screen.getByRole("dialog");
    expect(panel.className).toContain("h-[min(40rem");
    expect(panel.className).toContain("w-[min(62.5rem");
    await user.click(screen.getByRole("button", { name: /^RaceGOW/ }));
    await user.type(screen.getByRole("textbox"), "ladder");
    expect(screen.getByText("No matching items")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Search all collections" })
    );
    expect(
      screen.getByRole("button", { name: /^Standard Ladder 5x5/ })
    ).toBeTruthy();
  });
  it("moves collections that do not fit into a filterable popover", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <CatalogCollectionFilter
        collections={["A", "B", "C", "D", "E", "F"].map((id) => ({
          id: `Collection ${id}`,
          count: 1,
        }))}
        selected={[]}
        onChange={onChange}
      />
    );
    expect(screen.queryByRole("button", { name: /^Collection E/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /\+2 more/ }));
    await user.type(
      screen.getByRole("textbox", { name: "Filter collections" }),
      "F"
    );
    await user.click(
      screen.getByRole("menuitemcheckbox", { name: /Collection F/ })
    );
    expect(onChange).toHaveBeenCalledWith(["Collection F"]);
  });
  it("filters by collection on mobile and returns to the type list", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <MobileCatalog
        activeTool="select"
        onSelectPlacementElement={onSelect}
        onSelectTool={vi.fn()}
      />
    );
    await user.click(screen.getByRole("button", { name: /^MultiGP/ }));
    await user.click(screen.getByRole("button", { name: /^Barriers/ }));
    expect(screen.getByRole("heading", { name: "Barriers" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Net/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Hurdle/ }));
    expect(onSelect).toHaveBeenCalledWith("barrier", expect.any(String));
    await user.click(screen.getByRole("button", { name: "Back to types" }));
    expect(screen.getByText("Race obstacles")).toBeTruthy();
  });
  it("keeps recent variants distinct, bounded and consistent with Again", async () => {
    const user = userEvent.setup();
    const editor = useEditor.getState();
    editor.setActiveTool("select");
    const { remember } = usePlacementHistory.getState();
    remember(TRACKDRAW_CONE_ELEMENT_ID);
    remember(MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID);
    remember(MULTIGP_CORNER_FLAG_ELEMENT_ID);
    remember(MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID);
    remember(MULTIGP_CORNER_FLAG_ELEMENT_ID);
    render(<ElementPlacementControl showRecent />);
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: /Cone/ })).toBeNull();
    expect(
      screen.getByRole("button", { name: /Again.*Corner Flag/ })
    ).toBeTruthy();
    expect(screen.getByText("5x5")).toBeTruthy();
    expect(screen.getByText("7x6")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: /Championship Gate 7x6/ })
    );
    expect(useEditor.getState().ui.activePlacementElementId.gate).toBe(
      MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID
    );
    expect(usePlacementHistory.getState().recent[0]).toBe(
      MULTIGP_CORNER_FLAG_ELEMENT_ID
    );
    editor.setActiveTool("select");
    editor.setActivePlacementElementId("gate", null);
  });
  it("rearms the last mobile model and exits repeat without adding a shape", async () => {
    const user = userEvent.setup();
    const editor = useEditor.getState();
    editor.setActiveTool("select");
    const design = editor.track.design;
    usePlacementHistory
      .getState()
      .remember(MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID);
    const toggle = vi.fn();
    const { rerender } = render(
      <ElementPlacementControl showRecent onDismiss={vi.fn()} />
    );
    await user.click(
      screen.getByRole("button", { name: /Again.*Standard Gate/ })
    );
    expect(useEditor.getState().ui.activeTool).toBe("gate");
    expect(useEditor.getState().ui.activePlacementElementId.gate).toBe(
      MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
    );
    rerender(<ElementPlacementControl repeat onToggleRepeat={toggle} />);
    const repeat = screen.getByRole("button", { name: "Repeat" });
    expect(repeat.getAttribute("aria-pressed")).toBe("true");
    await user.click(repeat);
    expect(toggle).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(useEditor.getState().ui.activeTool).toBe("select");
    expect(useEditor.getState().track.design).toBe(design);
    editor.setActivePlacementElementId("gate", null);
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
