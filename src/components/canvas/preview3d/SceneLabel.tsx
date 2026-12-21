import { useEffect, useMemo, useLayoutEffect } from "react";
import * as THREE from "three";

export function SceneLabel({
  label,
  position,
  width: w,
  lift = false,
  handle,
}: {
  label: string;
  position: [number, number, number];
  width: number;
  lift?: boolean;
  handle?: "left" | "right";
}) {
  const { texture, draw } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = 96;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    function draw(text: string, isHandle: boolean) {
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, w, 96);
      ctx.fillStyle = isHandle ? "#f8fafc" : "#0f172a";
      ctx.beginPath();
      ctx.roundRect(0, 0, w, 96, 48);
      ctx.fill();
      ctx.font = "bold 54px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isHandle ? "#0f172a" : "#fff";
      ctx.fillText(text, w / 2, 50, w - 28);
      map.needsUpdate = true;
    }
    return { texture: map, draw };
  }, [w]);
  useLayoutEffect(() => draw(label, !!handle), [draw, label, handle]);
  useEffect(() => () => texture.dispose(), [texture]);
  // These screen-sized labels must stay legible over the transparent
  // grids and over gate posts intersecting the text.
  return (
    <sprite
      renderOrder={3}
      center={
        handle === "left"
          ? [1.18, 0.5]
          : handle
            ? [-0.23, 0.5]
            : lift
              ? [0.5, -1.75]
              : [0.5, 0.5]
      }
      position={position}
      scale={[(w * 0.02475) / 96, 0.02475, 1]}
      raycast={() => null}
    >
      <spriteMaterial
        map={texture}
        sizeAttenuation={false}
        transparent
        depthTest={!!handle}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}
