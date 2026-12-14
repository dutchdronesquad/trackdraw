// @vitest-environment happy-dom
import { expectCleanConsole } from "../helpers/console";
import { act } from "react";
import { IntlProvider } from "use-intl";
import login from "@lang/en-US/login.json";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
vi.mock("@/hooks/use-url-location", () => ({
  useUrlSearchParams: () =>
    new URLSearchParams("token=local-test&callbackURL=%2Fstudio"),
}));
vi.mock("@/lib/auth-client", () => ({
  canAutoVerifyMagicLink: () => true,
  clearMagicLinkRequestMarker: vi.fn(),
  authClient: { magicLink: { verify: vi.fn() } },
}));
import { MagicLinkConfirm } from "@/app/login/magic-link/MagicLinkConfirm";

expectCleanConsole();
it("hydrates the server confirmation before reading a browser auto-verification marker", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  const container = document.createElement("div");
  document.body.append(container);
  const view = (
    <IntlProvider locale="en" timeZone="UTC" messages={{ login }}>
      <MagicLinkConfirm />
    </IntlProvider>
  );
  container.innerHTML = renderToString(view);
  expect(container.textContent).toContain("Continue to TrackDraw");
  const onRecoverableError = vi.fn();
  let root!: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(container, view, { onRecoverableError });
  });
  try {
    await act(async () => {});
    expect(container.textContent).toContain("Signing you in");
    expect(onRecoverableError).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
