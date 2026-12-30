// @vitest-environment happy-dom

import type React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileQuickActionsOverlay } from "@/components/editor/mobile/MobileQuickActionsOverlay";
import { ToolsControls } from "@/components/editor/mobile/ToolsControls";
import { ViewControls } from "@/components/editor/mobile/ViewControls";

const toolProps: React.ComponentProps<typeof ToolsControls> = {
  activePlacementElementId: {},
  activeTool: "gate",
  canRedo: false,
  canUndo: true,
  onRedo: vi.fn(),
  onSelectPlacementElement: vi.fn(),
  onSelectTool: vi.fn(),
  onUndo: vi.fn(),
  tab: "2d",
};

const viewProps: React.ComponentProps<typeof ViewControls> = {
  hasPath: true,
  inspectorHint: "1 selected",
  mobileObstacleNumbersEnabled: true,
  mobileRulersEnabled: false,
  onFitView: vi.fn(),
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

  it("keeps canvas actions, the catalog and undo/redo reachable on mobile", () => {
    render(<ToolsControls {...toolProps} />);
    for (const name of ["Undo", "Redo"]) {
      expect(screen.getByRole("button", { name }).className).toContain(
        "min-h-12"
      );
    }
    for (const name of ["Select", "Pan", "Draw route"]) {
      expect(screen.getByRole("button", { name }).className).toContain(
        "min-h-10"
      );
    }
    expect(
      screen.getByRole("textbox", { name: "Search the catalog" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Gates/ })).toBeTruthy();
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

describe("mobile selection bar", () => {
  afterEach(cleanup);

  function selection(
    overrides: Partial<
      React.ComponentProps<typeof MobileQuickActionsOverlay>
    > = {}
  ) {
    const props = {
      className: "",
      mobilePrecisionStep: 0.05,
      mobilePrecisionStepLabel: "0.05 m",
      singleSelectedShapeLabel: "Gate",
      selectionLocked: false,
      selectionHasLockedShapes: false,
      singleSelectionCanNudge: true,
      singleSelectionCanRotate: true,
      onDeleteSelection: vi.fn(),
      onDuplicateSelection: vi.fn(),
      onRotateSelection: vi.fn(),
      onNudgeSelection: vi.fn(),
      onToggleSelectionLock: vi.fn(),
      ...overrides,
    };
    render(<MobileQuickActionsOverlay {...props} />);
    return props;
  }

  const button = (name: string) => screen.getByRole("button", { name });

  it("duplicates, rotates and nudges at the displayed precision without changing modes", () => {
    const props = selection();
    expect(screen.getByText("0.05 m")).toBeTruthy();
    for (const label of [
      "Duplicate",
      "+15°",
      "Right",
      "-15°",
      "Left",
      "Up",
      "Down",
    ])
      fireEvent.click(button(label));
    expect(props.onDuplicateSelection).toHaveBeenCalledOnce();
    expect(vi.mocked(props.onRotateSelection).mock.calls).toEqual([
      [15],
      [-15],
    ]);
    expect(vi.mocked(props.onNudgeSelection).mock.calls).toEqual([
      [0.05, 0],
      [-0.05, 0],
      [0, -0.05],
      [0, 0.05],
    ]);
  });

  it("only allows unlocking a locked gate", () => {
    const props = selection({
      selectionLocked: true,
      selectionHasLockedShapes: true,
    });
    for (const name of ["Duplicate", "Delete"])
      expect(button(name).hasAttribute("disabled")).toBe(true);
    expect(screen.queryByRole("button", { name: "Right" })).toBeNull();
    expect(screen.queryByRole("button", { name: "+15°" })).toBeNull();
    fireEvent.click(button("Unlock"));
    expect(props.onToggleSelectionLock).toHaveBeenCalledOnce();
  });

  it("omits rotation for cones and disables unsupported nudging", () => {
    selection({
      singleSelectedShapeLabel: "Cone",
      singleSelectionCanRotate: false,
      singleSelectionCanNudge: false,
    });
    expect(screen.queryByRole("button", { name: "-15°" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Up" })).toBeNull();
    expect(button("Duplicate")).toBeTruthy();
  });

  it("resumes the selected line without passing a click event as its ID", () => {
    const onResumeSelectedPath = vi.fn();
    selection({
      canResumePathEditing: true,
      onResumeSelectedPath,
      singleSelectionCanRotate: false,
    });
    fireEvent.click(button("Edit path"));
    expect(onResumeSelectedPath).toHaveBeenCalledExactlyOnceWith();
  });

  it("preserves the segment action in place of duplicate", () => {
    const onAddWaypoint = vi.fn();
    selection({
      canAddWaypoint: true,
      canResumePathEditing: true,
      onAddWaypoint,
      singleSelectionCanRotate: false,
    });
    fireEvent.click(button("Add point"));
    expect(onAddWaypoint).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull();
  });
});
