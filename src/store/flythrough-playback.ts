import { create } from "zustand";

type FlythroughPlaybackState = {
  /** Arc-length fraction of the active route, 0..1. */
  progress: number;
  /** Seconds for one traversal at the current speed, or null without a route. */
  durationSeconds: number | null;
  /** A pending scrub from the controls, consumed by the FPV camera. */
  seekRequest: number | null;
  publish: (progress: number, durationSeconds: number | null) => void;
  seek: (progress: number) => void;
  clearSeek: () => void;
  reset: () => void;
};

// Transient UI state only: never persisted and never part of a design.
export const useFlythroughPlayback = create<FlythroughPlaybackState>()(
  (set) => ({
    progress: 0,
    durationSeconds: null,
    seekRequest: null,
    publish: (progress, durationSeconds) => set({ progress, durationSeconds }),
    seek: (progress) =>
      set({
        progress: Math.min(1, Math.max(0, progress)),
        seekRequest: Math.min(1, Math.max(0, progress)),
      }),
    clearSeek: () => set({ seekRequest: null }),
    reset: () => set({ progress: 0, durationSeconds: null, seekRequest: null }),
  })
);

/** m:ss, rounded down so the elapsed time never runs ahead of the total. */
export function formatFlythroughTime(seconds: number) {
  const safe =
    Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, "0")}`;
}
