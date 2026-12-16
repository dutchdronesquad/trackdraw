// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

function gate(id: string): Shape {
  return { id, kind: "gate", x: 0, y: 0, rotation: 0, width: 2, height: 2 };
}

describe("TrackInfo", () => {
  beforeEach(() => {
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
