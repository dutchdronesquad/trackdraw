import { createContext, useContext, type ReactNode } from "react";
import { usePresentationStore } from "@/store/presentation";

const CurtainVisible = createContext(false);
const ObstacleNumbersVisible = createContext(false);

export function useRaceLineCurtain() {
  return useContext(CurtainVisible);
}
export function useObstacleNumbersVisible() {
  return useContext(ObstacleNumbersVisible);
}

/** Keep temporary camera and export decisions local to this scene. */
export function RaceLineOverlays({
  view,
  showObstacleNumbers = false,
  children,
}: {
  view: "orbit" | "flight" | "transparent";
  showObstacleNumbers?: boolean;
  children: ReactNode;
}) {
  const curtain = usePresentationStore((state) => state.raceLineCurtain);
  return (
    <CurtainVisible value={view === "orbit" && curtain}>
      <ObstacleNumbersVisible value={view === "orbit" && showObstacleNumbers}>
        {children}
      </ObstacleNumbersVisible>
    </CurtainVisible>
  );
}
