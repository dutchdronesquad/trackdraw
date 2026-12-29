// @vitest-environment happy-dom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { exportPng } from "@/lib/export/exportPng";
import { TrackInfo } from "@/components/editor/viewer/TrackInfo";
import { createDefaultDesign } from "@/lib/track/design";
import type { Shape } from "@/lib/types";
import { useEditor } from "@/store/editor";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-router")>();
  const { createRouterDouble } = await import("../../helpers/router");
  return { ...actual, ...createRouterDouble({}) };
});

vi.mock("@/lib/export/exportPng", () => ({ exportPng: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

function gate(id: string): Shape {
  return { id, kind: "gate", x: 0, y: 0, rotation: 0, width: 2, height: 2 };
}

describe("TrackInfo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const shapes = [gate("g1"), gate("g2"), gate("g3")];
    useEditor.getState().replaceDesign({
      ...createDefaultDesign(),
      title: "Club night",
      authorName: "Pilot",
      shapeOrder: shapes.map((shape) => shape.id),
      shapeById: Object.fromEntries(shapes.map((shape) => [shape.id, shape])),
    });
  });

  afterEach(cleanup);

  it("summarises the shared track and links to an editable Studio copy", () => {
    render(
      <TrackInfo
        layout="panel"
        title="Club night"
        studioHref="/studio?token=seed&view=2d"
      />
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Club night" })
    ).toBeTruthy();
    expect(screen.getByText(/^By Pilot/)).toBeTruthy();
    expect(screen.getByText("Obstacles")).toBeTruthy();
    expect(screen.queryByText("Lap")).toBeNull();

    const buildList = screen.getByRole("list");
    const gateRow = within(buildList).getByText("Gate").closest("li");
    expect(gateRow?.textContent).toContain("3");

    expect(
      screen
        .getByRole("link", { name: /Edit a copy in Studio/ })
        .getAttribute("href")
    ).toBe("/studio?token=seed&view=2d");
    expect(screen.queryByRole("button", { name: /Fly through/ })).toBeNull();
  });

  it.each(["panel", "sheet"] as const)(
    "downloads the shared layout from the %s",
    async (layout) => {
      const design = useEditor.getState().track.design;
      render(
        <TrackInfo
          layout={layout}
          title="Club night"
          studioHref="/studio"
          showObstacleNumbers={false}
        />
      );
      const button = screen.getByRole("button", { name: /Download 2D layout/ });
      fireEvent.click(button);
      expect(button.hasAttribute("disabled")).toBe(true);
      await waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
      expect(exportPng).toHaveBeenCalledExactlyOnceWith(
        design,
        "Club_night.png",
        "light",
        3,
        expect.objectContaining({
          includeObstacleNumbers: false,
          maxEdgePixels: 4096,
        })
      );
      expect(useEditor.getState().track.design).toBe(design);
    }
  );

  it("allows another attempt after a failed download", async () => {
    vi.mocked(exportPng).mockRejectedValueOnce(new Error("PNG render failed"));
    render(
      <TrackInfo layout="sheet" title="Club night" studioHref="/studio" />
    );
    const button = screen.getByRole("button", { name: /Download 2D layout/ });
    fireEvent.click(button);
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("offers a fly-through when the viewer can start one", () => {
    const onStartFlyThrough = vi.fn();
    render(
      <TrackInfo
        layout="sheet"
        title="Club night"
        studioHref="/studio"
        onStartFlyThrough={onStartFlyThrough}
      />
    );

    screen.getByRole("button", { name: /Fly through in 3D/ }).click();
    expect(onStartFlyThrough).toHaveBeenCalledOnce();
  });
});
