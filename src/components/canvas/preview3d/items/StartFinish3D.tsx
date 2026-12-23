import { useEffect, useMemo } from "react";
import { startPadMesh } from "@/lib/export/flythrough/startfinish";
import type { StartFinishShape } from "@/lib/types";

export function StartFinish3D({
  selected = false,
  shape,
}: {
  selected?: boolean;
  shape: StartFinishShape;
}) {
  const mesh = useMemo(() => startPadMesh(shape, selected), [shape, selected]);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh]
  );
  return <primitive object={mesh} />;
}
