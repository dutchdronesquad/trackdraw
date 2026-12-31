// @vitest-environment happy-dom

import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import MobileAppMenu from "@/components/editor/MobileAppMenu";

const sessionMock = vi.hoisted(() => ({
  data: null as {
    user?: {
      email?: string | null;
      name?: string | null;
      role?: string | null;
    } | null;
  } | null,
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signOut: vi.fn(),
    useSession: () => sessionMock,
  },
}));

vi.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => <button type="button">Theme toggle</button>,
}));
vi.mock("@/components/LanguagePicker", () => ({
  LanguagePicker: () => <button type="button">Language</button>,
}));

function renderMenu(fullHeight = false) {
  const props: React.ComponentProps<typeof MobileAppMenu> = {
    open: true,
    onOpenChange: vi.fn(),
    fullHeight,
    onExport: vi.fn(),
    onFeedback: vi.fn(),
    onImport: vi.fn(),
    onOpenAccount: vi.fn(),
    onOpenProjects: vi.fn(),
    onShare: vi.fn(),
  };

  render(<MobileAppMenu {...props} />);
  return props;
}

describe("MobileAppMenu", () => {
  afterEach(() => {
    cleanup();
    sessionMock.data = null;
  });

  it.each([
    ["Projects", "onOpenProjects"],
    ["Import", "onImport"],
    ["Export", "onExport"],
    ["Feedback", "onFeedback"],
    ["Share", "onShare"],
  ] as const)("closes the menu and runs %s", async (name, callback) => {
    const user = userEvent.setup();
    const props = renderMenu();
    await user.click(screen.getByRole("button", { name }));
    await waitFor(() => expect(props[callback]).toHaveBeenCalledOnce());
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("offers to sign in, or shows the account and its actions", async () => {
    renderMenu();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Dashboard" })).toBeNull();
    cleanup();

    sessionMock.data = {
      user: { email: "race@example.com", name: "Race Admin", role: "admin" },
    };
    const user = userEvent.setup();
    const props = renderMenu();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Race Admin" }));
    await waitFor(() => expect(props.onOpenAccount).toHaveBeenCalledOnce());
  });

  it("has its own close button when the header is hidden", async () => {
    const user = userEvent.setup();
    const props = renderMenu(true);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });
});
