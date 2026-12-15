import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_FPV_SETTINGS,
  normalizeFpvSettings,
  type FpvSettings,
} from "@/lib/track/fpv-settings";

type FpvState = {
  settings: FpvSettings;
  update: (patch: Partial<FpvSettings>) => void;
  reset: () => void;
};

// Browser preferences only: never part of a design or published snapshot.
export const useFpvSettings = create<FpvState>()(
  persist(
    (set) => ({
      settings: { ...DEFAULT_FPV_SETTINGS },
      update: (patch) =>
        set((state) => ({
          settings: normalizeFpvSettings({ ...state.settings, ...patch }),
        })),
      reset: () => set({ settings: { ...DEFAULT_FPV_SETTINGS } }),
    }),
    {
      name: "trackdraw.fpvSettings",
      storage: createJSONStorage(() => ({
        getItem: (key) => {
          try {
            return window.localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key, value) => {
          try {
            window.localStorage.setItem(key, value);
          } catch {
            /* storage unavailable */
          }
        },
        removeItem: (key) => {
          try {
            window.localStorage.removeItem(key);
          } catch {
            /* storage unavailable */
          }
        },
      })),
      partialize: (state) => ({ settings: state.settings }),
      merge: (persisted, current) => ({
        ...current,
        settings: normalizeFpvSettings(
          (persisted as { settings?: Partial<FpvSettings> } | undefined)
            ?.settings
        ),
      }),
    }
  )
);
