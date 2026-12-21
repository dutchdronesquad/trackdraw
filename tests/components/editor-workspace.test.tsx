// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createRef } from "react";
import { EditorWorkspace } from "@/components/editor/EditorWorkspace";
import { useEditorSplitView } from "@/hooks/editor/useEditorSplitView";
import type { EditorView } from "@/lib/editor/view";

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
vi.mock("@/components/editor/EditorViewDivider", () => ({
  EditorViewDivider: () => null,
}));
afterEach(cleanup);

function Workspace({ tab }: { tab: EditorView }) {
  const [canvasAreaRef, split] = useEditorSplitView(false);
  return (
    <EditorWorkspace
      tab={tab}
      onTabChange={vi.fn()}
      onOpenSplit={vi.fn()}
      flyMode={false}
      canvasAreaRef={canvasAreaRef}
      split={split}
      readOnly
      isMobile={false}
      canvasRef={createRef()}
      preview3DRef={createRef()}
      hasVisited3D={false}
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
