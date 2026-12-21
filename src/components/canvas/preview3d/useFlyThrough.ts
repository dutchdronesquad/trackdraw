import { useCallback, useState } from "react";

// The drone retains camera ownership until the return flight has landed.
export function useFlyThrough(hasPath: boolean, active: boolean) {
  const [phase, setPhase] = useState<"orbit" | "flight" | "return">("orbit");
  const [playing, setPlaying] = useState(false);
  // Hidden mobile previews stop rendering, so no frame can finish the return.
  if (!active && phase === "return") {
    setPhase("orbit");
    setPlaying(false);
  }
  const startFlyThrough = useCallback(() => {
    if (!hasPath) return;
    setPhase("flight");
    setPlaying(true);
  }, [hasPath]);
  const stopFlyThrough = useCallback(() => {
    // Keep the playback state so a moving camera can coast out of the route.
    setPhase((current) => (current === "flight" ? "return" : current));
  }, []);
  const releaseCamera = useCallback(() => {
    setPlaying(false);
    setPhase("orbit");
  }, []);
  const finishFlyThrough = useCallback(() => setPlaying(false), []);
  return {
    flyMode: phase !== "orbit",
    returning: phase === "return",
    playing,
    setPlaying,
    startFlyThrough,
    stopFlyThrough,
    releaseCamera,
    finishFlyThrough,
  };
}
