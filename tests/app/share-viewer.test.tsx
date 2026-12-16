// @vitest-environment happy-dom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ShareViewer from "@/app/share/ShareViewer";
import { createDefaultDesign } from "@/lib/track/design";

let lastTrackInfo:
  { mobileInitiallyOpen?: boolean; onMobileClose?: () => void } | undefined;

vi.mock("@/lib/browser-lazy", () => ({
  browserLazy: () =>
    function MockEditorShell({
      existingShareMode,
      initialTab,
      studioHref,
      title,
      trackInfo,
    }: {
      existingShareMode?: boolean;
      initialTab?: string;
      studioHref?: string;
      title?: string;
      trackInfo?: { mobileInitiallyOpen?: boolean; onMobileClose?: () => void };
    }) {
      lastTrackInfo = trackInfo;
      return (
        <div
          data-existing-share-mode={existingShareMode ? "true" : "false"}
          data-initial-tab={initialTab}
          data-studio-href={studioHref}
          data-title={title}
          data-track-info-open={
            trackInfo?.mobileInitiallyOpen ? "true" : "false"
          }
          data-testid="editor-shell"
        />
      );
    },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-router")>();
  const { createRouterDouble } = await import("../helpers/router");
  return {
    ...actual,
    ...createRouterDouble({
      usePathname: () => "/share/share-token",
      useSearchParams: () => new URLSearchParams("view=3d"),
    }),
  };
});

describe("ShareViewer", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 }))
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("opens stored shares in read-only mode with track info and a Studio copy link", () => {
    const design = createDefaultDesign();
    design.title = "Race day handoff";
    design.authorName = "Pilot";

    render(
      <ShareViewer
        design={design}
        initialTab="2d"
        shareToken="share-token"
        studioSeedToken="seed-token"
      />
    );

    const shell = screen.getByTestId("editor-shell");
    expect(shell.getAttribute("data-existing-share-mode")).toBe("true");
    expect(shell.getAttribute("data-initial-tab")).toBe("2d");
    expect(shell.getAttribute("data-studio-href")).toBe(
      "/studio?token=seed-token&view=3d"
    );
    expect(shell.getAttribute("data-title")).toBe("Race day handoff");
    expect(shell.getAttribute("data-track-info-open")).toBe("true");
    expect(screen.queryByRole("button", { name: /Dismiss/ })).toBeNull();
  });

  it("keeps the mobile track info closed after a visitor dismissed it", () => {
    const design = createDefaultDesign();

    const { rerender } = render(
      <ShareViewer
        design={design}
        initialTab="2d"
        shareToken="share-token-dismiss"
        studioSeedToken="seed-token"
      />
    );

    act(() => {
      lastTrackInfo?.onMobileClose?.();
      window.dispatchEvent(new Event("storage"));
    });
    rerender(
      <ShareViewer
        design={design}
        initialTab="2d"
        shareToken="share-token-dismiss"
        studioSeedToken="seed-token"
      />
    );

    expect(
      screen.getByTestId("editor-shell").getAttribute("data-track-info-open")
    ).toBe("false");
  });
});
