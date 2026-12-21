// @vitest-environment happy-dom

import { expectCleanConsole } from "../../helpers/console";
import type React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CanvasViewControl } from "@/components/editor/CanvasViewControl";
import Header from "@/components/editor/Header";

expectCleanConsole();

const undoMock = vi.fn();
const redoMock = vi.fn();
const useUndoRedoMock = vi.fn();

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-router")>();
  const { createRouterDouble } = await import("../../helpers/router");
  return {
    ...actual,
    ...createRouterDouble({
      usePathname: () => "/studio",
      useRouter: () => ({
        replace: vi.fn(),
      }),
      useSearchParams: () => new URLSearchParams(),
    }),
  };
});

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: {
    span: ({
      children,
      ...props
    }: React.HTMLAttributes<HTMLSpanElement> & {
      children?: React.ReactNode;
    }) => <span {...props}>{children}</span>,
  },
}));

vi.mock("@/components/editor/MobileAppMenu", () => ({
  default: ({ onFeedback }: { onFeedback: () => void }) => (
    <button type="button" onClick={onFeedback}>
      Mobile feedback
    </button>
  ),
}));

vi.mock("@/components/dialogs/AccountDialog", () => ({
  default: () => null,
}));

vi.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    children?: React.ReactNode;
  }) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  TooltipContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/hooks/useTheme", () => ({
  useTheme: () => "light",
}));

vi.mock("@/hooks/editor/useUndoRedo", () => ({
  useUndoRedo: () => useUndoRedoMock(),
}));

describe("Header", () => {
  afterEach(() => {
    cleanup();
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Unexpected header network request"))
    );
    undoMock.mockReset();
    redoMock.mockReset();
    useUndoRedoMock.mockReset();
    useUndoRedoMock.mockReturnValue({
      undo: undoMock,
      redo: redoMock,
      canUndo: false,
      canRedo: false,
    });
  });

  it("saves a local snapshot through the device status and opens settings", async () => {
    const save = vi.fn(),
      shortcuts = vi.fn();
    const user = userEvent.setup();
    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        onSaveSnapshot={save}
        onOpenShortcuts={shortcuts}
      />
    );
    await user.click(screen.getByRole("button", { name: "Save snapshot" }));
    expect(save).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Studio settings" }));
    expect(screen.getByRole("button", { name: /Imperial ft/ })).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Keyboard shortcuts" })
    );
    expect(shortcuts).toHaveBeenCalledOnce();
  });

  it("renders read-only review actions", () => {
    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        onShare={vi.fn()}
        readOnly
        studioHref="/studio?fromShare=1"
      />
    );

    expect(screen.getByText("Shared review")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Make editable copy" })
        .getAttribute("href")
    ).toBe("/studio?fromShare=1");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("toggles obstacle numbers from the canvas in 2D", async () => {
    const user = userEvent.setup();
    const update = vi.fn();
    render(
      <CanvasViewControl
        tab="2d"
        onTabChange={vi.fn()}
        showNumbers={false}
        onShowNumbers={update}
        splitView={{ active: false, available: true, onSelect: vi.fn() }}
      />
    );
    await user.click(screen.getByRole("button", { name: "View" }));
    expect(screen.queryByText("Environment")).toBeNull();
    await user.click(screen.getByRole("switch", { name: "Obstacle numbers" }));
    expect(update).toHaveBeenCalledWith(true);
  });

  it("keeps the active split view without a ratio preset menu", () => {
    render(
      <CanvasViewControl
        tab="2d"
        onTabChange={vi.fn()}
        showNumbers={false}
        onShowNumbers={vi.fn()}
        splitView={{ active: true, available: true, onSelect: vi.fn() }}
      />
    );
    expect(
      screen
        .getByRole("button", { name: "Side by side" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(screen.queryByRole("button", { name: "View options" })).toBeNull();
  });

  it("renames the project inline from the desktop title", async () => {
    const user = userEvent.setup();
    const onRenameTitle = vi.fn();
    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        title="Club practice"
        editableTitle="Club practice"
        onRenameTitle={onRenameTitle}
      />
    );

    await user.click(screen.getByRole("button", { name: "Rename project" }));
    const input = screen.getByRole("textbox", { name: "Project name" });
    await user.clear(input);
    await user.type(input, "  Winter league  {Enter}");

    expect(onRenameTitle).toHaveBeenCalledTimes(1);
    expect(onRenameTitle).toHaveBeenCalledWith("Winter league");
    expect(screen.queryByRole("textbox", { name: "Project name" })).toBeNull();
  });

  it("keeps the title when rename is cancelled or left empty", async () => {
    const user = userEvent.setup();
    const onRenameTitle = vi.fn();
    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        title="Club practice"
        editableTitle="Club practice"
        onRenameTitle={onRenameTitle}
      />
    );

    await user.click(screen.getByRole("button", { name: "Rename project" }));
    await user.type(
      screen.getByRole("textbox", { name: "Project name" }),
      " draft{Escape}"
    );
    await user.click(screen.getByRole("button", { name: "Rename project" }));
    await user.clear(screen.getByRole("textbox", { name: "Project name" }));
    await user.keyboard("{Enter}");

    expect(onRenameTitle).not.toHaveBeenCalled();
  });

  it("opens the mobile project menu and renames from it", async () => {
    const user = userEvent.setup();
    const onRenameTitle = vi.fn();
    const onOpenProjectManager = vi.fn();
    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        title="Club practice"
        editableTitle="Club practice"
        onRenameTitle={onRenameTitle}
        onOpenProjectManager={onOpenProjectManager}
        statusLabel="Synced 16:32"
        statusTone="success"
      />
    );

    await user.click(
      screen.getByRole("button", { name: "Project menu for Club practice" })
    );
    expect(
      screen.getByRole("menuitem", { name: "All projects…" })
    ).toBeTruthy();
    await user.click(screen.getByRole("menuitem", { name: "Rename" }));
    const input = screen.getByRole("textbox", { name: "Project name" });
    await user.clear(input);
    await user.type(input, "Venue layout{Enter}");

    expect(onRenameTitle).toHaveBeenCalledWith("Venue layout");
    expect(onOpenProjectManager).not.toHaveBeenCalled();
  });

  it("keeps only the mobile mode switch in the header", async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();

    render(<Header tab="2d" onTabChange={onTabChange} onShare={vi.fn()} />);

    const viewModeGroups = screen.getAllByRole("group", {
      name: "View mode",
    });
    expect(viewModeGroups).toHaveLength(1);
    await user.click(
      within(viewModeGroups[0]).getByRole("button", { name: "3D" })
    );
    expect(
      screen.queryByRole("button", { name: "Show obstacle numbers" })
    ).toBeNull();
    expect(onTabChange).toHaveBeenCalledWith("3d");
  });

  it("runs undo and redo actions when history is available", async () => {
    const user = userEvent.setup();

    useUndoRedoMock.mockReturnValue({
      undo: undoMock,
      redo: redoMock,
      canUndo: true,
      canRedo: true,
    });

    render(<Header tab="2d" onTabChange={vi.fn()} onShare={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Undo" }));
    await user.click(screen.getByRole("button", { name: "Redo" }));

    expect(undoMock).toHaveBeenCalledTimes(1);
    expect(redoMock).toHaveBeenCalledTimes(1);
  });

  it("retries failed account sync from the status indicator", async () => {
    const user = userEvent.setup();
    const onRetrySync = vi.fn();

    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        onShare={vi.fn()}
        statusLabel="Sync failed"
        statusTone="error"
        onRetrySync={onRetrySync}
      />
    );

    await user.click(
      screen.getByRole("button", {
        name: "Retry account sync (Sync failed)",
      })
    );

    expect(onRetrySync).toHaveBeenCalledTimes(1);
  });

  it("keeps feedback out of the desktop header and available in the mobile menu", async () => {
    const user = userEvent.setup();
    const onFeedback = vi.fn();
    render(
      <Header
        tab="2d"
        onTabChange={vi.fn()}
        onShare={vi.fn()}
        onImport={vi.fn()}
        onExport={vi.fn()}
        onOpenProjectManager={vi.fn()}
        onFeedback={onFeedback}
      />
    );

    expect(screen.queryByRole("button", { name: "Feedback" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Open app menu" }));
    await user.click(
      await screen.findByRole("button", { name: "Mobile feedback" })
    );

    expect(onFeedback).toHaveBeenCalledTimes(1);
  });
});
