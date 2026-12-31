// @vitest-environment happy-dom

import type React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewControls } from "@/components/editor/mobile/ViewControls";

const viewProps: React.ComponentProps<typeof ViewControls> = {
  hasPath: true,
  mobileObstacleNumbersEnabled: true,
  mobileRulersEnabled: false,
  onFitView: vi.fn(),
  onSetMobileObstacleNumbersEnabled: vi.fn(),
  onSetMobileRulersEnabled: vi.fn(),
  onStartFlyThrough: vi.fn(),
  onToggleSnapEnabled: vi.fn(),
  saveStatusLabel: "Saved",
  snapEnabled: true,
  tab: "2d",
};

describe("mobile editor controls", () => {
  afterEach(() => {
    cleanup();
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
