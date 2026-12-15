// @vitest-environment happy-dom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FpvSettingsControls } from "@/components/canvas/preview3d/fpv-settings-controls";
import { useFpvSettings } from "@/store/fpv-settings";
import { useMeasurementUnitStore } from "@/store/measurement-unit";
import { DEFAULT_FPV_SETTINGS } from "@/lib/track/fpv-settings";

beforeEach(() => {
  useFpvSettings.getState().reset();
  useMeasurementUnitStore.getState().setUnitSystem("metric");
});
afterEach(() => {
  cleanup();
  useFpvSettings.getState().reset();
  useMeasurementUnitStore.getState().setUnitSystem("metric");
});
describe("FPV preference controls", () => {
  it("adjusts values with sliders, toggles banking and resets", () => {
    render(<FpvSettingsControls />);
    const speed = screen.getByRole("slider", { name: "Flight speed" });
    fireEvent.keyDown(speed, { key: "ArrowRight" });
    expect(speed.getAttribute("aria-valuetext")).toBe("8 m/s");
    fireEvent.keyDown(speed, { key: "Home" });
    expect(speed.getAttribute("aria-valuetext")).toBe("1 m/s");
    const fov = screen.getByRole("slider", { name: "Field of view" });
    expect(fov.getAttribute("aria-valuetext")).toBe("72°");
    fireEvent.keyDown(fov, { key: "End" });
    expect(useFpvSettings.getState().settings.fov).toBe(120);
    fireEvent.keyDown(fov, { key: "Home" });
    fireEvent.keyDown(fov, { key: "ArrowRight" });
    expect(useFpvSettings.getState().settings.fov).toBe(41);
    fireEvent.click(screen.getByRole("switch", { name: "Banking" }));
    expect(useFpvSettings.getState().settings.bankingEnabled).toBe(false);
    expect(screen.getByText("Also used for video export.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(useFpvSettings.getState().settings).toEqual(DEFAULT_FPV_SETTINGS);
  });
  it("shows feet per second while keeping metre-based playback and persists normalized preferences", async () => {
    useMeasurementUnitStore.getState().setUnitSystem("imperial");
    render(<FpvSettingsControls showExportHint={false} />);
    const speed = screen.getByRole("slider", { name: "Flight speed" });
    fireEvent.keyDown(speed, { key: "ArrowRight" });
    expect(useFpvSettings.getState().settings.speedMps).toBe(8);
    expect(speed.getAttribute("aria-valuetext")).toMatch(/ft\/s$/);
    expect(screen.queryByText("Also used for video export.")).toBeNull();
    const saved = window.localStorage.getItem("trackdraw.fpvSettings")!;
    useFpvSettings.setState({ settings: { ...DEFAULT_FPV_SETTINGS } });
    window.localStorage.setItem("trackdraw.fpvSettings", saved);
    await useFpvSettings.persist.rehydrate();
    expect(useFpvSettings.getState().settings.speedMps).toBe(8);
    window.localStorage.setItem(
      "trackdraw.fpvSettings",
      JSON.stringify({
        state: { settings: { fov: 999, speedMps: null } },
        version: 0,
      })
    );
    await useFpvSettings.persist.rehydrate();
    expect(useFpvSettings.getState().settings).toEqual({
      ...DEFAULT_FPV_SETTINGS,
      fov: 120,
    });
  });
});
