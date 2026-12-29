// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createRef } from "react";
import { EditorWorkspace } from "@/components/editor/EditorWorkspace";
import { useEditorSplitView } from "@/hooks/editor/useEditorSplitView";
import type { EditorView } from "@/lib/editor/view";

vi.mock("use-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/lib/browser-lazy", () => ({
  browserLazy:
    () =>
    ({ active }: { active?: boolean }) =>
      active === undefined ? <p>2D canvas</p> : <p>3D preview</p>,
}));
vi.mock("@/components/editor/DesktopInspectorPanel", () => ({
  DesktopInspectorPanel: () => null,
}));
vi.mock("@/components/editor/ElementPlacementControl", () => ({
  ElementPlacementControl: () => null,
}));
vi.mock("@/components/editor/StatusBar", () => ({ default: () => null }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Workspace({
  tab,
  visited = false,
  mobile = false,
  onChange,
}: {
  tab: EditorView;
  visited?: boolean;
  mobile?: boolean;
  onChange?: (view: EditorView | "split") => void;
}) {
  const [canvasAreaRef, split] = useEditorSplitView(mobile, mobile);
  return (
    <EditorWorkspace
      tab={tab}
      onTabChange={onChange ?? vi.fn()}
      onOpenSplit={onChange ? () => onChange("split") : split.open}
      onOpenMobileInspector={vi.fn()}
      flyMode={false}
      canvasAreaRef={canvasAreaRef}
      split={onChange ? { ...split, available: true } : split}
      readOnly={!mobile && !onChange}
      isMobile={mobile}
      canvasRef={createRef()}
      preview3DRef={createRef()}
      hasVisited3D={visited}
      mobileRulersEnabled={false}
      mobileMultiSelectEnabled={false}
      onShowNumbers={vi.fn()}
      showObstacleNumbers
      cursorPos={null}
      snapActive={false}
      onCursorChange={vi.fn()}
      onSnapChange={vi.fn()}
      onMobileMultiSelectStart={vi.fn()}
      onFlyModeChange={vi.fn()}
      onResumeSelectedPath={vi.fn()}
    />
  );
}

it("mounts 3D when route navigation changes the view without the toolbar handler", () => {
  const { rerender } = render(<Workspace tab="2d" />);
  expect(screen.queryByText("3D preview")).toBeNull();
  rerender(<Workspace tab="3d" />);
  expect(screen.getByText("3D preview")).toBeTruthy();
});

it("removes the outgoing pane from interaction immediately on rapid view changes", () => {
  const { rerender } = render(<Workspace tab="3d" visited />);
  const plan = screen.getByText("2D canvas").parentElement!;
  const preview = screen.getByText("3D preview").parentElement!;
  for (const tab of ["2d", "3d", "2d"] as const) {
    rerender(<Workspace tab={tab} visited />);
    expect(plan.hasAttribute("inert")).toBe(tab === "3d");
    expect(preview.hasAttribute("inert")).toBe(tab === "2d");
  }
});

it("stacks views on a phone, uses columns at 600px and restores the phone ratio", () => {
  let resize!: (width: number) => void;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        resize = (width) =>
          callback(
            [{ contentRect: { width } }] as ResizeObserverEntry[],
            this as unknown as ResizeObserver
          );
      }
      observe() {}
      disconnect() {}
    }
  );
  render(<Workspace tab="2d" mobile />);
  act(() => resize(390));
  const mode = screen.getByRole("button", { name: "stacked" });
  fireEvent.click(mode);
  expect(mode.getAttribute("aria-pressed")).toBe("true");
  const divider = screen.getByRole("separator");
  expect(divider.getAttribute("aria-orientation")).toBe("horizontal");
  expect(divider.getAttribute("aria-valuenow")).toBe("45");
  expect(screen.getByRole("button", { name: "expand2d" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "expand3d" })).toBeTruthy();
  fireEvent.keyDown(divider, { key: "ArrowDown", shiftKey: true });
  expect(divider.getAttribute("aria-valuenow")).toBe("50");
  fireEvent.keyDown(divider, { key: "ArrowUp" });
  for (const width of [600, 708, 844]) {
    act(() => resize(width));
    expect(screen.queryByRole("separator")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "sideBySide" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(screen.getByText("2D canvas").parentElement?.style.right).toContain(
      "--plan-width"
    );
    expect(screen.getByText("3D preview").parentElement?.style.left).toContain(
      "--preview-start"
    );
  }
  act(() => resize(390));
  expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe(
    "49"
  );
});

it.each(["2d", "3d"] as const)(
  "keeps the mobile switch over the %s canvas",
  (tab) => {
    render(<Workspace tab={tab} mobile />);
    const control = screen.getByRole("group", { name: "ariaLabel" });
    expect(control.parentElement?.parentElement).toBe(
      screen.getByText("2D canvas").parentElement?.parentElement?.parentElement
    );
    expect(
      control.querySelector("[aria-pressed=true]")?.getAttribute("aria-label")
    ).toBe(tab === "2d" ? "canvas2dShort" : "preview3dShort");
  }
);

it("keeps the most recent view choice when a snapshot update is delayed", () => {
  const change = vi.fn();
  render(<Workspace tab="2d" onChange={change} />);
  const panes = screen.getByText("2D canvas").parentElement!.parentElement!;
  const updates: Array<() => void> = [];
  const start = vi.fn(({ update }: { update: () => void }) => {
    updates.push(update);
    return { ready: Promise.resolve() };
  });
  Object.assign(panes, { startViewTransition: start });

  fireEvent.click(screen.getByRole("button", { name: "preview3dShort" }));
  fireEvent.click(screen.getByRole("button", { name: "sideBySide" }));
  expect(start).toHaveBeenLastCalledWith(
    expect.objectContaining({ types: ["plan"] })
  );
  for (const update of updates) update();
  expect(change.mock.calls).toEqual([["split"]]);
});

it("uses digits for view changes except while typing or using modifiers", () => {
  const change = vi.fn();
  render(
    <>
      <Workspace tab="2d" onChange={change} />
      <input />
    </>
  );
  for (const key of ["1", "2", "3"]) {
    fireEvent.keyDown(screen.getByRole("textbox"), { key });
    fireEvent.keyDown(window, { key, ctrlKey: true });
  }
  expect(change).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: "2" });
  fireEvent.keyDown(window, { key: "3" });
  expect(change.mock.calls).toEqual([["3d"], ["split"]]);
});
