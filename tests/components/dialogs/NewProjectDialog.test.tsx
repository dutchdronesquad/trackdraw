// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import NewProjectDialog from "@/components/dialogs/NewProjectDialog";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

afterEach(cleanup);

function renderDialog(
  overrides: Partial<React.ComponentProps<typeof NewProjectDialog>> = {}
) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    onCreateProject: vi.fn(),
    onBackupProject: vi.fn(),
    hasContent: false,
    ...overrides,
  };
  render(<NewProjectDialog {...props} />);
  return props;
}

describe("NewProjectDialog", () => {
  it("offers a venue-sized field with an editable lap", async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    await user.click(screen.getByRole("button", { name: /Tiny Whoop gym/ }));
    await user.click(
      screen.getByRole("button", { name: /Sportpaleis Alkmaar/ })
    );
    await user.click(screen.getByRole("button", { name: "Create project" }));
    expect(props.onCreateProject).toHaveBeenCalledWith({
      location: "alkmaar",
      width: 46,
      height: 42,
      title: "Sportpaleis Alkmaar",
    });
  });
  it("creates a named project on the outdoor field by default", async () => {
    const user = userEvent.setup();
    const props = renderDialog();

    expect(
      screen
        .getByRole("button", { name: /Outdoor field/ })
        .getAttribute("aria-pressed")
    ).toBe("true");
    await user.type(screen.getByLabelText("Name"), "  Club night  ");
    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(props.onCreateProject).toHaveBeenCalledWith({
      title: "Club night",
      width: 60,
      height: 40,
    });
  });

  it("offers a measured editable Tiny Whoop layout without changing blank presets", async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    await user.click(
      screen.getByRole("button", { name: /Sportpaleis Alkmaar/ })
    );
    await user.click(screen.getByRole("button", { name: /Tiny Whoop gym/ }));
    await user.click(screen.getByRole("button", { name: "Create project" }));
    expect(props.onCreateProject).toHaveBeenCalledWith({
      title: "",
      width: 22.3,
      height: 15.4,
      starter: "tiny-whoop-gym",
    });
  });

  it("uses the picked preset or a custom size", async () => {
    const user = userEvent.setup();
    const props = renderDialog();

    await user.click(screen.getByRole("button", { name: /Indoor hall/ }));
    await user.click(screen.getByRole("button", { name: "Create project" }));
    expect(props.onCreateProject).toHaveBeenLastCalledWith({
      title: "",
      width: 40,
      height: 20,
    });

    await user.click(screen.getByRole("button", { name: /Custom/ }));
    const width = screen.getByLabelText(/^Width/);
    await user.clear(width);
    await user.type(width, "25 m");
    const length = screen.getByLabelText(/^Length/);
    await user.clear(length);
    await user.type(length, "2 m");
    await user.click(screen.getByRole("button", { name: "Create project" }));
    expect(props.onCreateProject).toHaveBeenLastCalledWith({
      title: "",
      width: 25,
      height: 5,
    });
  });

  it("offers a backup only when the current track has content", async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(screen.queryByRole("button", { name: "Back it up" })).toBeNull();
    cleanup();

    const props = renderDialog({ hasContent: true });
    expect(screen.getByText("Replaces the current track.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Back it up" }));
    expect(props.onBackupProject).toHaveBeenCalled();
  });
});
