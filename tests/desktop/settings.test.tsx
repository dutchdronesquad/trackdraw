// @vitest-environment happy-dom
import React, { useState } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Settings } from "../../experiments/tauri-desktop/renderer/settings/Settings.jsx";
import { AccountProfileView } from "@/components/dialogs/AccountDialog/ProfileView";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/dialogs/AccountDialog", () => ({
  default: ({ view }: { view: string }) => <p>Settings content: {view}</p>,
}));
vi.mock("../../experiments/tauri-desktop/renderer/shims/auth.mjs", () => ({
  setDesktopSettingsUser: vi.fn(),
}));
const original = Object.getOwnPropertyDescriptor(window, "trackdrawDesktop");
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
  if (original) Object.defineProperty(window, "trackdrawDesktop", original);
  else Reflect.deleteProperty(window, "trackdrawDesktop");
});
function bridge(status: string, settingsAccess = false, teamsAccess = false) {
  const native = {
    platform: "win32",
    account: vi.fn(async () => ({
      status,
      ...(status !== "signedOut"
        ? {
            account: {
              id: "pilot",
              name: "Pilot",
              email: "pilot@example.invalid",
              settingsAccess,
              teamsAccess,
            },
          }
        : {}),
    })),
    signInSettings: vi.fn(),
    resizeSettings: vi.fn(async () => {}),
    closeSettings: vi.fn(),
    onSettingsTab: vi.fn(async () => () => {}),
    settingsRequest: vi.fn(async ({ path }: { path: string }) => ({
      status: 200,
      body:
        path === "/api/account/session"
          ? {
              user: {
                id: "pilot",
                name: "Pilot",
                email: "pilot@example.invalid",
              },
            }
          : { teams: [] },
    })),
  };
  Object.defineProperty(window, "trackdrawDesktop", {
    configurable: true,
    value: native,
  });
  return native;
}
it("keeps all five tabs available while signed out without making account requests", async () => {
  const native = bridge("signedOut");
  render(<Settings />);
  expect(
    await screen.findByText(
      /Local projects remain available without signing in/
    )
  ).toBeTruthy();
  expect(screen.getAllByRole("tab")).toHaveLength(5);
  expect(native.settingsRequest).not.toHaveBeenCalled();
});
it("retries an offline connection without opening browser sign-in", async () => {
  const native = bridge("offline", true);
  render(<Settings />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Check connection" })
  );
  await waitFor(() => expect(native.account).toHaveBeenCalledTimes(2));
  expect(native.signInSettings).not.toHaveBeenCalled();
  expect(native.settingsRequest).not.toHaveBeenCalled();
});
it("routes the API-key deep link into Integrations and supports keyboard tab navigation", async () => {
  window.history.replaceState(null, "", "/?settings=apiKeys");
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify({ enabled: false, authenticated: true }))
  );
  const native = bridge("connected", true);
  render(<Settings />);
  expect(await screen.findByText("Settings content: apiKeys")).toBeTruthy();
  expect(native.settingsRequest).toHaveBeenCalledWith({
    path: "/api/account/session",
    method: "GET",
  });
  const integrations = screen.getByRole("tab", { name: "Integrations" });
  expect(integrations.getAttribute("aria-selected")).toBe("true");
  integrations.focus();
  await userEvent.keyboard("{ArrowLeft}");
  expect(
    screen.getByRole("tab", { name: "Privacy" }).getAttribute("aria-selected")
  ).toBe("true");
});
it("saves the desktop profile on blur and leaves the form open without a Save button", async () => {
  const save = vi.fn();
  function Profile() {
    const [name, setName] = useState("Pilot");
    return (
      <AccountProfileView
        autoSave
        isPending={false}
        isMobile={false}
        user={{ name: "Pilot", email: "pilot@example.invalid" }}
        name={name}
        saving={false}
        changingEmail={false}
        hasNameChanged={name !== "Pilot"}
        error={null}
        onNameChange={setName}
        onResetError={() => {}}
        onSave={save}
      />
    );
  }
  render(<Profile />);
  const input = screen.getByRole("textbox");
  await userEvent.clear(input);
  await userEvent.type(input, "New pilot");
  await userEvent.tab();
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
  expect(screen.getByRole("textbox")).toBeTruthy();
});

it("asks for explicit team access before mounting team management", async () => {
  window.history.replaceState(null, "", "/?settings=teams");
  const native = bridge("connected", true);
  render(<Settings />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Connect team management" })
  );
  expect(native.signInSettings).toHaveBeenCalledWith(true);
  expect(screen.queryByText("Settings content: teams")).toBeNull();
});
it("opens the shared team management with an opted-in grant", async () => {
  window.history.replaceState(null, "", "/?settings=teams");
  bridge("connected", true, true);
  render(<Settings />);
  expect(await screen.findByText("Settings content: teams")).toBeTruthy();
});
