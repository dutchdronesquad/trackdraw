// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioWelcomeDialog } from "@/components/editor/StudioWelcomeDialog";

const callbacks = () => ({ onDismiss: vi.fn(), onOpenProject: vi.fn() });
afterEach(cleanup);

describe("Studio welcome", () => {
  it("does not render when the design is ineligible or already dismissed", () => {
    render(
      <StudioWelcomeDialog open={false} isMobile={false} {...callbacks()} />
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("introduces the product and dismisses without creating or replacing a project", async () => {
    const user = userEvent.setup();
    const actions = callbacks();
    render(<StudioWelcomeDialog open isMobile={false} {...actions} />);
    expect(
      screen.getByRole("dialog").getAttribute("aria-labelledby")
    ).toBeTruthy();
    expect(screen.getByText("Lay it out")).toBeTruthy();
    expect(screen.getByText("Fly it in 3D")).toBeTruthy();
    expect(screen.getByText("Share it")).toBeTruthy();
    expect(screen.queryByText("Start with guidance")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Start designing" }));
    expect(actions.onDismiss).toHaveBeenCalledOnce();
    expect(actions.onOpenProject).not.toHaveBeenCalled();
  });

  it("opens Projects through the existing shell callback", async () => {
    const user = userEvent.setup();
    const actions = callbacks();
    render(<StudioWelcomeDialog open isMobile={false} {...actions} />);
    await user.click(screen.getByRole("button", { name: "Open a project" }));
    expect(actions.onOpenProject).toHaveBeenCalledOnce();
    expect(actions.onDismiss).not.toHaveBeenCalled();
  });

  it("dismisses with the header close button or Escape", async () => {
    const user = userEvent.setup();
    const actions = callbacks();
    render(<StudioWelcomeDialog open isMobile={false} {...actions} />);
    await user.click(
      screen.getByRole("button", { name: "Close introduction" })
    );
    await user.keyboard("{Escape}");
    expect(actions.onDismiss).toHaveBeenCalledTimes(2);
  });

  it("offers the same actions in a mobile sheet without a close button", async () => {
    const user = userEvent.setup();
    const actions = callbacks();
    render(<StudioWelcomeDialog open isMobile {...actions} />);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Close introduction" })
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Start designing" }));
    expect(actions.onDismiss).toHaveBeenCalledOnce();
  });
});
