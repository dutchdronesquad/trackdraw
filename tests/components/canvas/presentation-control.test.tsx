// @vitest-environment happy-dom
import { useEditor } from "@/store/editor";
import { encodeDesign, decodeDesign } from "@/lib/share";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { saveProject, loadProject } from "@/lib/projects";
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  EnvironmentOptions,
  EnvironmentPicker,
} from "@/components/canvas/preview3d/presentation-control";
import { OverlayControls } from "@/components/canvas/preview3d/overlay-controls";
import { TooltipProvider } from "@/components/AppTooltip";
import { vi } from "vitest";
import { toast } from "sonner";
import { locations, type LocationDefinition } from "@/lib/track/locations";
import * as locationRegistry from "@/lib/track/locations";
import { onTestFinished } from "vitest";
vi.mock("sonner", () => ({ toast: vi.fn() }));
function Controls({
  drawer,
  readOnly = false,
}: {
  drawer: boolean;
  readOnly?: boolean;
}) {
  return (
    <TooltipProvider>
      <EnvironmentPicker preview readOnly={readOnly} />
      <OverlayControls
        drawer={drawer}
        preview
        showNumbers
        onShowNumbers={() => {}}
      />
    </TooltipProvider>
  );
}
import { usePresentationStore } from "@/store/presentation";

beforeEach(() => {
  useEditor.getState().newProject();
  usePresentationStore.getState().setSafetyNets(true);
  usePresentationStore.getState().setRaceLineCurtain(true);
  usePresentationStore.getState().setMode("design");
  usePresentationStore.getState().setOutdoorGrid(false);
  usePresentationStore.getState().setHallGrid(false);
});
afterEach(() => {
  cleanup();
  usePresentationStore.getState().setMode("design");
});

describe("3D environment controls", () => {
  it.each(["bar", "drawer"] as const)(
    "remembers the Sports hall grid independently of Daylight from the %s",
    async (variant) => {
      render(<Controls drawer={variant === "drawer"} />);
      fireEvent.click(screen.getByRole("button", { name: "Grid" }));
      fireEvent.click(screen.getByRole("button", { name: "Sports hall" }));
      const grid = screen.getByRole("button", {
        name: "Planning grid",
      });
      const attr = "aria-pressed";
      expect(grid.getAttribute(attr)).toBe("false");
      fireEvent.click(grid);
      expect(grid.getAttribute(attr)).toBe("true");
      expect(usePresentationStore.getState().outdoorGrid).toBe(false);
      const saved = window.localStorage.getItem("trackdraw.presentation")!;
      cleanup();
      usePresentationStore.getState().setMode("design");
      usePresentationStore.getState().setHallGrid(false);
      window.localStorage.setItem("trackdraw.presentation", saved);
      await usePresentationStore.persist.rehydrate();
      expect(usePresentationStore.getState().mode).toBe("hall");
      expect(usePresentationStore.getState().hallGrid).toBe(true);
    }
  );

  it.each(["bar", "drawer"] as const)(
    "remembers net visibility for the venue in the %s",
    async (variant) => {
      render(<Controls drawer={variant === "drawer"} />);
      fireEvent.click(screen.getByRole("button", { name: "Grid" }));
      const venue = screen.getByRole("button", { name: "Sportpaleis Alkmaar" });
      fireEvent.click(venue);
      expect(venue.getAttribute("aria-pressed")).toBe("true");
      expect(useEditor.getState().track.design.location?.id).toBe("alkmaar");
      const nets = screen.getByRole("button", { name: "Safety nets" });
      expect(nets.getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(nets);
      expect(nets.getAttribute("aria-pressed")).toBe("false");
      const saved = window.localStorage.getItem("trackdraw.presentation")!;
      fireEvent.click(screen.getAllByRole("button", { name: "Grid" }).at(-1)!);
      expect(venue.getAttribute("aria-pressed")).toBe("false");
      expect(screen.queryByRole("button", { name: "Safety nets" })).toBeNull();
      cleanup();
      usePresentationStore.getState().setSafetyNets(true);
      window.localStorage.setItem("trackdraw.presentation", saved);
      await usePresentationStore.persist.rehydrate();
      expect(usePresentationStore.getState().safetyNets).toBe(false);
    }
  );
  it("restores dimensions after reopening and shares only the active venue", () => {
    const editor = useEditor.getState();
    const current = () => useEditor.getState().track.design;
    editor.updateField({ width: 27, height: 15, ceilingHeight: 6 });
    editor.setLocation("alkmaar");
    editor.updateField({ width: 90, gridStep: 2 });
    const design = current();
    expect(design.field).toMatchObject({
      width: 46,
      height: 42,
      ceilingHeight: 11,
      gridStep: 2,
    });
    saveProject(design);
    editor.replaceDesign(loadProject(design.id)!);
    editor.setLocation(undefined);
    expect(current().field).toMatchObject({
      width: 27,
      height: 15,
      ceilingHeight: 6,
      gridStep: 2,
    });
    usePresentationStore.getState().setMode("outdoor");
    const shared = decodeDesign(encodeDesign(design))!;
    expect(shared.location).toEqual({ id: "alkmaar" });
    expect(publicTeamSnapshot(design, "public").location).toEqual(
      shared.location
    );
    editor.replaceDesign(shared);
    render(<Controls drawer readOnly />);
    expect(screen.queryByRole("button", { name: "Daylight" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Safety nets" }));
    expect(current().location).toEqual({ id: "alkmaar" });
    expect(usePresentationStore.getState().mode).toBe("outdoor");
  });
  it("keeps the daylight grid independent of environment and remembers it after reload", async () => {
    render(<Controls drawer />);
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.queryByRole("button", { name: "Planning grid" })).toBeNull();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Daylight" }).at(-1)!
    );
    const grid = screen.getByRole("button", { name: "Planning grid" });
    expect(grid.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(grid);
    expect(grid.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getAllByRole("button", { name: "Grid" }).at(-1)!);
    expect(usePresentationStore.getState().outdoorGrid).toBe(true);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Daylight" }).at(-1)!
    );
    expect(
      screen
        .getByRole("button", { name: "Planning grid" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    // Rehydrate from the exact stored preference, including the independent grid state.
    const saved = window.localStorage.getItem("trackdraw.presentation")!;
    usePresentationStore.setState({ outdoorGrid: false });
    window.localStorage.setItem("trackdraw.presentation", saved);
    await usePresentationStore.persist.rehydrate();
    expect(usePresentationStore.getState().outdoorGrid).toBe(true);
  });

  it("toggles the planning grid from the compact desktop menu", () => {
    render(<Controls drawer={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: "Daylight" }).at(-1)!
    );
    const grid = screen.getByRole("button", { name: "Planning grid" });
    fireEvent.click(grid);
    expect(grid.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getAllByRole("button", { name: "Grid" }).at(-1)!);
    expect(screen.queryByRole("button", { name: "Planning grid" })).toBeNull();
  });

  it("switches between the design grid and daylight", () => {
    render(<Controls drawer />);
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    const grid = screen.getAllByRole("button", { name: "Grid" }).at(-1)!;
    const daylight = screen
      .getAllByRole("button", { name: "Daylight" })
      .at(-1)!;
    expect(grid.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(daylight);
    expect(usePresentationStore.getState().mode).toBe("outdoor");
    expect(daylight.getAttribute("aria-pressed")).toBe("true");
    expect(grid.getAttribute("aria-pressed")).toBe("false");
  });

  it("opens the environment choice from the active scene", async () => {
    render(<EnvironmentPicker preview />);
    fireEvent.click(screen.getAllByRole("button", { name: "Grid" }).at(-1)!);
    fireEvent.click(await screen.findByRole("button", { name: "Daylight" }));
    expect(usePresentationStore.getState().mode).toBe("outdoor");
  });

  it("keeps a saved low-detail daylight choice as Daylight", async () => {
    window.localStorage.setItem(
      "trackdraw.presentation",
      JSON.stringify({ state: { mode: "outdoor-low" }, version: 0 })
    );
    await usePresentationStore.persist.rehydrate();
    expect(usePresentationStore.getState().mode).toBe("outdoor");
    usePresentationStore.getState().setMode("design");
    window.localStorage.setItem(
      "trackdraw.presentation",
      JSON.stringify({ state: { mode: "sunset" }, version: 0 })
    );
    await usePresentationStore.persist.rehydrate();
    expect(usePresentationStore.getState().mode).toBe("design");
  });
});

describe("ground marker settings", () => {
  it("keeps the marker mode as a browser preference but not the picked route", async () => {
    usePresentationStore.getState().setGroundMarkers("auto");
    usePresentationStore
      .getState()
      .setGroundMarkerRoute({ designId: "d", routeId: "r" });
    const saved = JSON.parse(
      window.localStorage.getItem("trackdraw.presentation")!
    );
    expect(saved.state).toEqual({
      mode: "design",
      groundMarkers: "auto",
      outdoorGrid: false,
      hallGrid: false,
      safetyNets: true,
      raceLineCurtain: true,
    });
    usePresentationStore.getState().setGroundMarkers("off");
  });
});

it("offers only locations in 2D and undoes the location without undoing a later edit", () => {
  const editor = useEditor.getState();
  editor.updateField({ width: 29, height: 31 });
  render(<EnvironmentPicker preview={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Location" }));
  expect(screen.queryByRole("group", { name: "Scenes" })).toBeNull();
  expect(screen.queryByRole("searchbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Sportpaleis Alkmaar" }));
  const action = vi.mocked(toast).mock.calls.at(-1)?.[1]?.action;
  if (!action || typeof action !== "object" || !("onClick" in action))
    throw new Error("Missing Undo");
  editor.updateField({ gridStep: 2 });
  fireEvent.click(
    render(<button onClick={action.onClick}>Undo</button>).getByText("Undo")
  );
  expect(useEditor.getState().track.design.field).toMatchObject({
    width: 29,
    height: 31,
    gridStep: 2,
  });
});

it("orders and searches thirty locations and offers feedback for missing venues", () => {
  useEditor.getState().setLocation("alkmaar");
  const close = vi.fn();
  const catalog: LocationDefinition[] = Array.from(locations);
  for (let i = 29; i > 0; i--)
    catalog.push({
      id: String(i),
      name: "Arena " + String(i).padStart(2, "0"),
      floor: { width: i, height: 10 },
      ceilingHeight: 5,
      aids: [],
    });
  const mocked = vi
    .spyOn(locationRegistry, "locations", "get")
    .mockReturnValue(catalog as unknown as typeof locations);
  onTestFinished(() => mocked.mockRestore());
  const { container } = render(
    <EnvironmentOptions
      preview
      readOnly={false}
      close={close}
      onChoose={vi.fn()}
    />
  );
  const list = screen.getByRole("group", { name: "Locations" });
  expect(list.querySelectorAll("button")).toHaveLength(30);
  expect(list.querySelector("button")?.textContent).toContain("Sportpaleis");
  expect(list.querySelectorAll("button")[1].textContent).toContain("Arena 01");
  expect(container.querySelectorAll("svg[viewBox^='-']")).toHaveLength(29);
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "ARENA 27" } });
  expect(screen.queryByRole("group", { name: "Scenes" })).toBeNull();
  expect(list.querySelectorAll("button")).toHaveLength(1);
  fireEvent.keyDown(search, { key: "ArrowDown" });
  expect(document.activeElement?.textContent).toContain("Arena 27");
  fireEvent.change(search, { target: { value: "Moon" } });
  fireEvent.click(screen.getByRole("button", { name: "Suggest it" }));
  expect(close).toHaveBeenCalled();
});

it("keeps scene choices personal and disables markers without a Race Line", () => {
  const design = useEditor.getState().track.design;
  render(<Controls drawer readOnly />);
  expect(
    screen
      .getByRole("button", { name: "Ground markers" })
      .hasAttribute("disabled")
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Grid" }));
  expect(screen.queryByRole("group", { name: "Locations" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Daylight" }));
  expect(useEditor.getState().track.design).toBe(design);
  expect(usePresentationStore.getState().mode).toBe("outdoor");
});

it.each(["bar", "drawer"] as const)(
  "remembers the 3D Race Line curtain in the %s without editing the project",
  async (variant) => {
    const before = useEditor.getState().track.design;
    render(<Controls drawer={variant === "drawer"} readOnly />);
    const button = screen.getByRole("button", { name: "Race Line curtain" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    const saved = localStorage.getItem("trackdraw.presentation")!;
    cleanup();
    usePresentationStore.getState().setRaceLineCurtain(true);
    localStorage.setItem("trackdraw.presentation", saved);
    await usePresentationStore.persist.rehydrate();
    expect(usePresentationStore.getState().raceLineCurtain).toBe(false);
    expect(useEditor.getState().track.design).toBe(before);
  }
);

it("centers a displaced course as a unit and reverses the shift after reopening", () => {
  const editor = useEditor.getState();
  const design = () => useEditor.getState().track.design;
  editor.updateField({ width: 150, height: 90 });
  const a = editor.addShape({
    kind: "gymbench",
    x: 80,
    y: 50,
    rotation: 90,
    length: 4,
    depth: 1,
    height: 0.3,
    locked: true,
  });
  const b = editor.addShape({
    kind: "gymbench",
    x: 100,
    y: 50,
    rotation: 90,
    length: 4,
    depth: 1,
    height: 0.3,
  });
  const line = editor.addShape({
    kind: "polyline",
    x: 0,
    y: 0,
    rotation: 0,
    points: [
      { x: 82, y: 50, z: 2 },
      { x: 97, y: 50, z: 3 },
    ],
  });
  editor.clearHistory();
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  vi.advanceTimersByTime(100);
  expect(editor.setLocation("alkmaar")).toBe("centered");
  expect(design().shapeById[a]).toMatchObject({
    x: 13,
    y: 21,
    rotation: 90,
    locked: true,
  });
  expect(design().shapeById[b]).toMatchObject({ x: 33, y: 21 });
  expect(design().shapeById[line]).toMatchObject({
    points: [
      { x: 15, y: 21, z: 2 },
      { x: 30, y: 21, z: 3 },
    ],
  });
  useEditor.temporal.getState().undo();
  expect(design().shapeById[a].x).toBe(80);
  expect(design().location).toBeUndefined();
  useEditor.temporal.getState().redo();
  expect(design().shapeById[a].x).toBe(13);
  expect(decodeDesign(encodeDesign(design()))!.location).toEqual({
    id: "alkmaar",
  });
  saveProject(design());
  editor.replaceDesign(loadProject(design().id)!);
  editor.updateShape(b, { x: 34 });
  editor.setLocation(undefined);
  expect(design().shapeById[a]).toMatchObject({ x: 80, y: 50 });
  expect(design().shapeById[b]).toMatchObject({ x: 101, y: 50 });
  expect(design().field.width).toBe(150);
});
it("keeps a fitting layout in place and warns rather than scaling a wide track", () => {
  const editor = useEditor.getState();
  const a = editor.addShape({
    kind: "cone",
    x: 8,
    y: 5,
    radius: 1,
    rotation: 0,
  });
  editor.setLocation("alkmaar");
  expect(useEditor.getState().track.design.shapeById[a].x).toBe(8);
  editor.setLocation(undefined);
  const b = editor.addShape({
    kind: "cone",
    x: 88,
    y: 5,
    radius: 1,
    rotation: 0,
  });
  expect(editor.setLocation("alkmaar")).toBe("oversized");
  const { shapeById } = useEditor.getState().track.design;
  expect(shapeById[b].x - shapeById[a].x).toBe(80);
  expect((shapeById[b].x + shapeById[a].x) / 2).toBe(23);
});
