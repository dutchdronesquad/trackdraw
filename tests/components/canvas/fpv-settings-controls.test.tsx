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
  it("accepts precise values, clamps on blur, resets and keeps invalid edits out of playback", () => {
    render(<FpvSettingsControls />);
    const fov = screen.getByRole("spinbutton", {
      name: "Vertical field of view",
    });
    fireEvent.change(fov, { target: { value: "95" } });
    expect(useFpvSettings.getState().settings.fov).toBe(95);
    fireEvent.change(fov, { target: { value: "" } });
    expect(useFpvSettings.getState().settings.fov).toBe(95);
    fireEvent.blur(fov);
    expect((fov as HTMLInputElement).value).toBe("95");
    fireEvent.change(fov, { target: { value: "150" } });
    fireEvent.blur(fov);
    expect(useFpvSettings.getState().settings.fov).toBe(120);
    fireEvent.click(screen.getByRole("button", { name: "Banking · On" }));
    expect(useFpvSettings.getState().settings.bankingEnabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(useFpvSettings.getState().settings).toEqual(DEFAULT_FPV_SETTINGS);
  });
  it("edits feet per second while retaining metre-based playback and persists normalized preferences", async () => {
    useMeasurementUnitStore.getState().setUnitSystem("imperial");
    render(<FpvSettingsControls />);
    fireEvent.change(screen.getByRole("spinbutton", { name: "Flight speed" }), {
      target: { value: "32.80839895" },
    });
    expect(useFpvSettings.getState().settings.speedMps).toBeCloseTo(10);
    const saved = window.localStorage.getItem("trackdraw.fpvSettings")!;
    useFpvSettings.setState({ settings: { ...DEFAULT_FPV_SETTINGS } });
    window.localStorage.setItem("trackdraw.fpvSettings", saved);
    await useFpvSettings.persist.rehydrate();
    expect(useFpvSettings.getState().settings.speedMps).toBeCloseTo(10);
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
