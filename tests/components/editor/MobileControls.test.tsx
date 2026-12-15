// @vitest-environment happy-dom

import type React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToolsControls } from "@/components/editor/mobile/ToolsControls";
import { ViewControls } from "@/components/editor/mobile/ViewControls";

const toolProps: React.ComponentProps<typeof ToolsControls> = {
  activePlacementElementId: {},
  activeTool: "gate",
  canRedo: false,
  canUndo: true,
  onOpenCatalog: vi.fn(),
  onRedo: vi.fn(),
  onSelectPlacementElement: vi.fn(),
  onSelectTool: vi.fn(),
  onUndo: vi.fn(),
  tab: "2d",
};

const viewProps: React.ComponentProps<typeof ViewControls> = {
  hasPath: true,
  inspectorHint: "1 selected",
  mobileGizmoEnabled: false,
  mobileObstacleNumbersEnabled: true,
  mobileRulersEnabled: false,
  onFitView: vi.fn(),
  onSetMobileGizmoEnabled: vi.fn(),
  onSetMobileObstacleNumbersEnabled: vi.fn(),
  onSetMobileRulersEnabled: vi.fn(),
  onStartFlyThrough: vi.fn(),
  onTabChange: vi.fn(),
  onToggleSnapEnabled: vi.fn(),
  saveStatusLabel: "Saved",
  snapEnabled: true,
  tab: "2d",
};

describe("mobile editor controls", () => {
  afterEach(() => {
    cleanup();
  });

  it("keeps canvas actions, Catalog and undo/redo reachable with mobile tap targets", () => {
    render(<ToolsControls {...toolProps} />);
    for (const name of ["Undo", "Redo", "Catalog", "Select", "Grab", "Path"]) {
      expect(screen.getByRole("button", { name }).className).toContain(
        "min-h-12"
      );
    }
    expect(screen.getByText("Recent")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gate" })).toBeNull();
  });

  it("keeps view drawer actions and toggles at mobile target size", () => {
    render(<ViewControls {...viewProps} />);

    for (const name of ["Fit to field", "Snap", "Rulers", "Obstacle numbers"]) {
      expect(
        screen.getByRole("button", { name: new RegExp(name) }).className
      ).toContain("min-h-12");
    }
  });

  it("keeps read-only share actions compact but touch-friendly", () => {
    render(
      <ViewControls
        {...viewProps}
        onShare={vi.fn()}
        readOnly
        showShareActions
        studioHref="/studio?from=share"
      />
    );

    expect(
      screen.getByRole("link", { name: "Editable copy" }).className
    ).toContain("min-h-12");
    expect(screen.getByRole("button", { name: "Share" }).className).toContain(
      "min-h-12"
    );
  });
});
