import { describe, expect, it } from "vitest";
import {
  advanceFpvProgress,
  DEFAULT_FPV_SETTINGS,
  normalizeFpvSettings,
} from "@/lib/track/fpv-settings";

describe("FPV physical playback", () => {
  it("covers the same physical distance on different route lengths and frame rates", () => {
    for (const length of [70, 700]) {
      for (const fps of [30, 60, 120]) {
        let progress = 0;
        for (let frame = 0; frame < 5 * fps; frame++)
          progress = advanceFpvProgress(progress, 1 / fps, length, 7, false);
        expect(progress * length).toBeCloseTo(35, 7);
      }
      expect(advanceFpvProgress(0, length / 7, length, 7, false)).toBeCloseTo(
        1
      );
    }
  });
  it("stops at open endpoints, wraps closed routes and does not advance during pause", () => {
    expect(advanceFpvProgress(0.9, 2, 10, 7, false)).toBe(1);
    expect(advanceFpvProgress(0.9, 2, 10, 7, true)).toBeCloseTo(0.3);
    expect(advanceFpvProgress(0.4, 0, 10, 7, true)).toBe(0.4);
    expect(advanceFpvProgress(0, 1, 0, 7, true)).toBe(0);
  });
  it("rounds existing fractional speed preferences to whole metres per second", () => {
    expect(normalizeFpvSettings({ speedMps: 0.5 }).speedMps).toBe(1);
    expect(normalizeFpvSettings({ speedMps: 7.5 }).speedMps).toBe(8);
    expect(normalizeFpvSettings({ speedMps: 39.5 }).speedMps).toBe(40);
  });
  it("normalizes missing, corrupt and out-of-range preferences", () => {
    expect(normalizeFpvSettings()).toEqual(DEFAULT_FPV_SETTINGS);
    expect(
      normalizeFpvSettings({ fov: Infinity, uptilt: NaN, speedMps: NaN })
    ).toEqual(DEFAULT_FPV_SETTINGS);
    expect(
      normalizeFpvSettings({
        fov: 180,
        uptilt: -5,
        speedMps: 0,
        bankingEnabled: false,
      })
    ).toEqual({ fov: 120, uptilt: 0, speedMps: 1, bankingEnabled: false });
  });
});
