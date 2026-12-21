import { useEffect, useMemo } from "react";
import * as THREE from "three";

export function SceneLabel({
  label,
  position,
  width: w,
  lift = false,
}: {
  label: string;
  position: [number, number, number];
  width: number;
  lift?: boolean;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(0, 0, w, 96, 48);
    ctx.fill();
    ctx.font = "bold 54px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText(label, w / 2, 50, w - 28);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [label, w]);
  useEffect(() => () => texture.dispose(), [texture]);
  // These screen-sized labels must stay legible over the transparent
  // grids and over gate posts intersecting the text.
  return (
    <sprite
      renderOrder={3}
      center={lift ? [0.5, -1.75] : [0.5, 0.5]}
      position={position}
      scale={[(w * 0.02475) / 96, 0.02475, 1]}
      raycast={() => null}
    >
      <spriteMaterial
        map={texture}
        sizeAttenuation={false}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}
