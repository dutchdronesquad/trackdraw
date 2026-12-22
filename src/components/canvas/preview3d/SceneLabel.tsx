import { useEffect, useMemo, useLayoutEffect } from "react";
import * as THREE from "three";

export function SceneLabel({
  label,
  position,
  width,
  dark = false,
  lift = false,
  handle,
}: {
  label: string;
  position: [number, number, number];
  width: number;
  dark?: boolean;
  lift?: boolean;
  handle?: "right" | "tilt";
}) {
  const { texture, draw } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = 96;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    function draw(text: string, isHandle: boolean) {
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, width, 96);
      const light = isHandle && !dark;
      ctx.fillStyle = light ? "#f8fafc" : "#0f172a";
      ctx.beginPath();
      ctx.roundRect(0, 0, width, 96, 48);
      ctx.fill();
      ctx.font = "bold 54px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = light ? "#0f172a" : "#fff";
      ctx.fillText(text, width / 2, 50, width - 28);
      map.needsUpdate = true;
    }
    return { texture: map, draw };
  }, [width, dark]);
  useLayoutEffect(() => draw(label, !!handle), [draw, label, handle]);
  useEffect(() => () => texture.dispose(), [texture]);
  const center: [number, number] =
    handle === "tilt"
      ? [1.16, 1.34]
      : handle === "right"
        ? [-110 / width, 0.5]
        : lift
          ? [0.5, -1.75]
          : [0.5, 0.5];
  return (
    <sprite
      renderOrder={3}
      center={center}
      position={position}
      scale={[(width * 0.02475) / 96, 0.02475, 1]}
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
