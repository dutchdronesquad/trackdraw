import { createContext, useContext } from "react";
import type { FlyPlayerState } from "./useFlyPlayer";
import styles from "./FlyPlayer.module.css";

export type Tray = "camera" | "settings" | "export";
export type VideoShape = "16:9" | "1:1" | "9:16";
export type VideoQuality = "720p" | "1080p" | "4K";

export const initialPanel = {
  tray: null as Tray | null,
  /** Put away by the user: only a tap, a click or a key brings them back. */
  hidden: false,
  /** On screen right now. The controls rest while the lap plays. */
  awake: true,
  help: false,
  full: false,
  shape: "16:9" as VideoShape,
  quality: "1080p" as VideoQuality,
  exported: false,
};
export type Panel = typeof initialPanel;

type Context = {
  player: FlyPlayerState;
  panel: Panel;
  setPanel: (next: Partial<Panel>) => void;
  toggleTray: (tray: Tray) => void;
  toggleFull: () => void;
  hide: () => void;
  exit: () => void;
  title: string;
};
const FlyPlayerContext = createContext<Context | null>(null);
export const FlyPlayerProvider = FlyPlayerContext.Provider;
export function useFly() {
  const context = useContext(FlyPlayerContext);
  if (!context) throw new Error("Fly player controls need their player");
  return context;
}

/** Class names from the player's own stylesheet. */
export function s(...names: (string | false | undefined)[]) {
  return names
    .flatMap((name) => (name ? name.split(" ") : []))
    .map((name) => styles[name] ?? "")
    .join(" ");
}
