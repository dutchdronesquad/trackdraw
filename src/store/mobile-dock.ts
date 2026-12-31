import { create } from "zustand";

export type DockPanel = "curve" | "nudge" | null;

interface MobileDockState {
  /** Extra control shown for the current selection. */
  panel: DockPanel;
  /** Whether the list of details or waypoints is open. */
  expanded: boolean;
  /** Something is being dragged on the map, so the sheet moves out of the way. */
  mapDrag: boolean;
  /** The map no longer shows the whole course, so it can be fitted again. */
  viewMoved: boolean;
  /** Part of the canvas that the open sheet covers, in CSS pixels. */
  cover: { bottom: number; right: number };
  setPanel: (panel: DockPanel) => void;
  setExpanded: (expanded: boolean) => void;
  setMapDrag: (mapDrag: boolean) => void;
  setViewMoved: (viewMoved: boolean) => void;
  setCover: (cover: { bottom: number; right: number }) => void;
}

// Shared by the dock and the canvas. This is view state of the current
// device, so it stays out of the project and its undo history.
export const useMobileDock = create<MobileDockState>()((set) => ({
  panel: null,
  expanded: false,
  mapDrag: false,
  viewMoved: false,
  cover: { bottom: 0, right: 0 },
  setPanel: (panel) => set({ panel }),
  setExpanded: (expanded) => set({ expanded }),
  setMapDrag: (mapDrag) => set({ mapDrag }),
  setViewMoved: (viewMoved) => set({ viewMoved }),
  setCover: (cover) =>
    set((state) =>
      state.cover.bottom === cover.bottom && state.cover.right === cover.right
        ? state
        : { cover }
    ),
}));
