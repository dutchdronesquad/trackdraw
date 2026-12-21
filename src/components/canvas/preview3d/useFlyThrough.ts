import { useCallback, useState } from "react";

// The drone retains camera ownership until the return flight has landed.
export function useFlyThrough(hasPath: boolean) {
  const [phase, setPhase] = useState<"orbit" | "flight" | "return">("orbit");
  const [playing, setPlaying] = useState(false);
  const startFlyThrough = useCallback(() => {
    if (!hasPath) return;
    setPhase("flight");
    setPlaying(true);
  }, [hasPath]);
  const stopFlyThrough = useCallback(() => {
    setPlaying(false);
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
