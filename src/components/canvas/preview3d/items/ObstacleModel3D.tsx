import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import type { ObstacleModel } from "@/lib/track/obstacle-models";

/** Mounts a shared obstacle model and keeps its selection and memory in sync. */
export function ObstacleModel3D({
  model,
  selected,
}: {
  model: ObstacleModel;
  selected: boolean;
}) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => () => model.dispose(), [model]);
  useEffect(() => {
    model.setSelected(selected);
    invalidate();
  }, [model, selected, invalidate]);
  return <primitive object={model.group} />;
}
