// @vitest-environment happy-dom
import { useEditor } from "@/store/editor";
import { encodeDesign, decodeDesign } from "@/lib/share";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { saveProject, loadProject } from "@/lib/projects";
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PreviewEnvironmentSwitch,
  PreviewViewControl,
} from "@/components/canvas/preview3d/presentation-control";
import { usePresentationStore } from "@/store/presentation";

beforeEach(() => {
  useEditor.getState().newProject();
  usePresentationStore.getState().setSafetyNets(true);
  usePresentationStore.getState().setMode("design");
  usePresentationStore.getState().setOutdoorGrid(false);
  usePresentationStore.getState().setHallGrid(false);
});
afterEach(() => {
  cleanup();
  usePresentationStore.getState().setMode("design");
});

describe("3D environment controls", () => {
  it.each(["menu", "drawer", "overlay"] as const)(
    "remembers the Sports hall grid independently of Daylight from the %s",
    async (variant) => {
      render(<PreviewEnvironmentSwitch variant={variant} />);
      fireEvent.click(screen.getByRole("button", { name: "Sports hall" }));
      const grid = screen.getByRole("switch", {
        name: "Planning grid",
      });
      const attr = "aria-checked";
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

  it.each(["menu", "drawer", "overlay"] as const)(
    "remembers net visibility for the venue in the %s",
    async (variant) => {
      render(<PreviewEnvironmentSwitch variant={variant} />);
      const venue = screen.getByRole("button", { name: "Sportpaleis Alkmaar" });
      fireEvent.click(venue);
      expect(venue.getAttribute("aria-pressed")).toBe("true");
      expect(useEditor.getState().track.design.location?.id).toBe("alkmaar");
      const nets = screen.getByRole("switch", { name: "Safety nets" });
      expect(nets.getAttribute("aria-checked")).toBe("true");
      fireEvent.click(nets);
      expect(nets.getAttribute("aria-checked")).toBe("false");
      const saved = window.localStorage.getItem("trackdraw.presentation")!;
      fireEvent.click(screen.getByRole("button", { name: "Grid" }));
      expect(venue.getAttribute("aria-pressed")).toBe("false");
      expect(screen.queryByRole("switch", { name: "Safety nets" })).toBeNull();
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
    render(<PreviewEnvironmentSwitch variant="drawer" readOnly />);
    expect(screen.queryByRole("button", { name: "Daylight" })).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Safety nets" }));
    expect(current().location).toEqual({ id: "alkmaar" });
    expect(usePresentationStore.getState().mode).toBe("outdoor");
  });
  it("keeps the daylight grid independent of environment and remembers it after reload", async () => {
    render(<PreviewEnvironmentSwitch variant="drawer" />);
    expect(screen.queryByRole("switch", { name: "Planning grid" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Daylight" }));
    const grid = screen.getByRole("switch", { name: "Planning grid" });
    expect(grid.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(grid);
    expect(grid.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(usePresentationStore.getState().outdoorGrid).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Daylight" }));
    expect(
      screen
        .getByRole("switch", { name: "Planning grid" })
        .getAttribute("aria-checked")
    ).toBe("true");
    // Rehydrate from the exact stored preference, including the independent grid state.
    const saved = window.localStorage.getItem("trackdraw.presentation")!;
    usePresentationStore.setState({ outdoorGrid: false });
    window.localStorage.setItem("trackdraw.presentation", saved);
    await usePresentationStore.persist.rehydrate();
    expect(usePresentationStore.getState().outdoorGrid).toBe(true);
  });

  it("toggles the planning grid from the compact desktop menu", () => {
    render(<PreviewEnvironmentSwitch variant="menu" />);
    fireEvent.click(screen.getByRole("button", { name: "Daylight" }));
    const grid = screen.getByRole("switch", { name: "Planning grid" });
    fireEvent.click(grid);
    expect(grid.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("switches between the design grid and daylight", () => {
    render(<PreviewEnvironmentSwitch variant="drawer" />);
    const grid = screen.getByRole("button", { name: "Grid" });
    const daylight = screen.getByRole("button", { name: "Daylight" });
    expect(grid.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(daylight);
    expect(usePresentationStore.getState().mode).toBe("outdoor");
    expect(daylight.getAttribute("aria-pressed")).toBe("true");
    expect(grid.getAttribute("aria-pressed")).toBe("false");
  });

  it("opens the environment choice from the View menu", async () => {
    render(<PreviewViewControl />);
    fireEvent.click(screen.getByRole("button", { name: "View" }));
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
    });
    usePresentationStore.getState().setGroundMarkers("off");
  });
});
