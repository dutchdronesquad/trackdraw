import { useEditor } from "./editor";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OutdoorQuality } from "@/lib/track/outdoor-presentation";

export type Scene = "design" | "outdoor" | "hall";
export type PresentationMode =
  Scene | import("@/lib/track/locations").LocationId;

export function useEnvironmentMode(): PresentationMode {
  const location = useEditor((s) => s.track.design.location?.id);
  const scene = usePresentationStore((s) => s.mode);
  return location ?? scene;
}
export type GroundMarkerMode = "off" | "auto";

type GroundMarkerRouteChoice = { designId: string; routeId: string };
type SavedPresentation = {
  mode?: unknown;
  groundMarkers?: unknown;
  outdoorGrid?: unknown;
  hallGrid?: unknown;
  raceLineCurtain?: unknown;
  safetyNets?: unknown;
};

export const usePresentationStore = create<{
  outdoorGrid: boolean;
  hallGrid: boolean;
  raceLineCurtain: boolean;
  setRaceLineCurtain: (visible: boolean) => void;
  safetyNets: boolean;
  setSafetyNets: (visible: boolean) => void;
  setHallGrid: (visible: boolean) => void;
  setOutdoorGrid: (visible: boolean) => void;
  mode: Scene;
  setMode: (mode: Scene) => void;
  /** Auto follows the first Race Line, or the one picked for this design. */
  groundMarkers: GroundMarkerMode;
  setGroundMarkers: (mode: GroundMarkerMode) => void;
  groundMarkerRoute: GroundMarkerRouteChoice | null;
  setGroundMarkerRoute: (choice: GroundMarkerRouteChoice | null) => void;
}>()(
  persist(
    (set) => ({
      outdoorGrid: false,
      hallGrid: false,
      raceLineCurtain: true,
      setRaceLineCurtain: (raceLineCurtain) => set({ raceLineCurtain }),
      safetyNets: true,
      setSafetyNets: (safetyNets) => set({ safetyNets }),
      setHallGrid: (hallGrid) => set({ hallGrid }),
      setOutdoorGrid: (outdoorGrid) => set({ outdoorGrid }),
      mode: "design",
      setMode: (mode) => set({ mode }),
      groundMarkers: "off",
      setGroundMarkers: (groundMarkers) => set({ groundMarkers }),
      groundMarkerRoute: null,
      setGroundMarkerRoute: (groundMarkerRoute) => set({ groundMarkerRoute }),
    }),
    {
      name: "trackdraw.presentation",
      // A picked Race Line belongs to one design and session; the mode is a preference.
      partialize: ({
        mode,
        groundMarkers,
        outdoorGrid,
        hallGrid,
        raceLineCurtain,
        safetyNets,
      }) => ({
        mode,
        groundMarkers,
        outdoorGrid,
        hallGrid,
        raceLineCurtain,
        safetyNets,
      }),
      merge: (saved, current) => {
        const state = saved as SavedPresentation | undefined;
        const groundMarkers: GroundMarkerMode =
          state?.groundMarkers === "auto" ? "auto" : "off";
        // Low detail is chosen automatically now; keep the daylight choice.
        const daylight =
          state?.mode === "outdoor" || state?.mode === "outdoor-low";
        const mode: Scene =
          state?.mode === "hall" ? state.mode : daylight ? "outdoor" : "design";
        return {
          ...current,
          mode,
          groundMarkers,
          raceLineCurtain: state?.raceLineCurtain !== false,
          safetyNets: state?.safetyNets !== false,
          hallGrid: state?.hallGrid === true,
          outdoorGrid: state?.outdoorGrid === true,
        };
      },
    }
  )
);

export function usePlanningGrid() {
  const mode = useEnvironmentMode();
  return usePresentationStore((state) =>
    isIndoor(mode) ? state.hallGrid : mode === "outdoor" && state.outdoorGrid
  );
}

export function useSceneryQuality(
  isTouch: boolean,
  shapeCount: number,
  field: { width: number; height: number }
): OutdoorQuality | null {
  const mode = useEnvironmentMode();
  if (mode === "design") return null;
  // A single shadow map becomes expensive on dense courses and too coarse on wide fields.
  const span = Math.max(field.width, field.height);
  return isTouch || shapeCount >= 200 || span > 180 ? "low" : "full";
}

export function isIndoor(mode: PresentationMode) {
  return mode !== "design" && mode !== "outdoor";
}
