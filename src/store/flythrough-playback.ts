import { create } from "zustand";

type FlythroughPlaybackState = {
  /**
   * Place in the lap, 0..1. Below zero is the opening before the start line,
   * from -1 at its first frame, so a place in the lap never shifts with it.
   */
  progress: number;
  /** Seconds for one lap at the current speed, or null without a route. */
  durationSeconds: number | null;
  /** Seconds before the lap starts, 0 without an opening. */
  openingSeconds: number;
  /** Laps completed since the start. */
  lap: number;
  /** A pending jump to a place in the lap, consumed by the active camera. */
  seekRequest: number | null;
  /** Pending seconds to step, which may cross into another lap. */
  nudgeRequest: number | null;
  /** The timeline is held, so the clock waits. */
  scrubbing: boolean;
  publish: (
    progress: number,
    durationSeconds: number | null,
    openingSeconds?: number,
    lap?: number
  ) => void;
  seek: (progress: number) => void;
  nudge: (seconds: number) => void;
  setScrubbing: (scrubbing: boolean) => void;
  clearSeek: () => void;
  reset: () => void;
};

const empty = {
  progress: 0,
  durationSeconds: null,
  openingSeconds: 0,
  lap: 0,
  seekRequest: null,
  nudgeRequest: null,
  scrubbing: false,
};

/** The same place, updated every frame without rendering React. */
export const playhead = { progress: 0 };

// Transient UI state only: never persisted and never part of a design.
export const useFlythroughPlayback = create<FlythroughPlaybackState>()(
  (set, get) => ({
    ...empty,
    publish: (progress, durationSeconds, openingSeconds = 0, lap = 0) => {
      playhead.progress = progress;
      set({ progress, durationSeconds, openingSeconds, lap });
    },
    seek: (value) => {
      const first = get().openingSeconds > 0 ? -1 : 0;
      const progress = Math.min(1, Math.max(first, value));
      playhead.progress = progress;
      set({ progress, seekRequest: progress, nudgeRequest: null });
    },
    nudge: (seconds) =>
      set({ nudgeRequest: (get().nudgeRequest ?? 0) + seconds }),
    setScrubbing: (scrubbing) => set({ scrubbing }),
    clearSeek: () => set({ seekRequest: null, nudgeRequest: null }),
    reset: () => {
      playhead.progress = 0;
      set(empty);
    },
  })
);

/** m:ss, rounded down so the elapsed time never runs ahead of the total. */
export function formatFlythroughTime(seconds: number) {
  const safe =
    Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, "0")}`;
}
