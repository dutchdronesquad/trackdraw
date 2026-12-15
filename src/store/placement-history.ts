import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  getTrackElementCatalogEntry,
  type TrackElementCatalogId,
} from "@/lib/track/elements/catalog";

interface PlacementHistory {
  recent: TrackElementCatalogId[];
  remember: (id: TrackElementCatalogId) => void;
}

export function sanitizePlacementHistory(
  ids: unknown
): TrackElementCatalogId[] {
  if (!Array.isArray(ids)) return [];
  return [
    ...new Set(
      ids.filter(
        (id): id is TrackElementCatalogId =>
          typeof id === "string" && Boolean(getTrackElementCatalogEntry(id))
      )
    ),
  ].slice(0, 5);
}

// A UI preference, independent from project data and undo history.
export const usePlacementHistory = create<PlacementHistory>()(
  persist(
    (set) => ({
      recent: [],
      remember: (id) =>
        set((state) => ({
          recent: sanitizePlacementHistory([id, ...state.recent]),
        })),
    }),
    {
      name: "trackdraw.placement-history",
      partialize: ({ recent }) => ({ recent }),
      merge: (saved, current) => ({
        ...current,
        recent: sanitizePlacementHistory(
          (saved as { recent?: unknown } | undefined)?.recent
        ),
      }),
    }
  )
);
