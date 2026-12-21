import { useEffect, useMemo, useLayoutEffect } from "react";
import * as THREE from "three";

export function SceneLabel({
  label,
  position,
  width: w,
  shortcut,
  lift = false,
  handle,
}: {
  label: string;
  position: [number, number, number];
  width: number;
  shortcut?: { key: string; active: boolean };
  lift?: boolean;
  handle?: "left" | "right";
}) {
  const width = w + (shortcut ? 340 : 0);
  const { texture, draw } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = 96;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    function draw(
      text: string,
      isHandle: boolean,
      key?: string,
      active?: boolean
    ) {
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, width, 96);
      ctx.fillStyle = isHandle ? "#f8fafc" : "#0f172a";
      ctx.beginPath();
      ctx.roundRect(0, 0, width, 96, 48);
      ctx.fill();
      ctx.font = "bold 54px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isHandle ? "#0f172a" : "#fff";
      ctx.fillText(text, w / 2, 50, w - 28);
      if (key) {
        ctx.fillStyle = active ? "#1d4ed8" : "#e2e8f0";
        ctx.beginPath();
        ctx.roundRect(w, 12, 164, 72, 16);
        ctx.fill();
        ctx.fillStyle = active ? "#fff" : "#334155";
        ctx.font = "bold 48px sans-serif";
        ctx.fillText(key, w + 82, 51, 144);
        ctx.fillStyle = active ? "#1d4ed8" : "#475569";
        ctx.fillText("→ 1°", w + 242, 51);
      }
      map.needsUpdate = true;
    }
    return { texture: map, draw };
  }, [w, width]);
  useLayoutEffect(
    () => draw(label, !!handle, shortcut?.key, shortcut?.active),
    [draw, label, handle, shortcut?.key, shortcut?.active]
  );
  useEffect(() => () => texture.dispose(), [texture]);
  // Keep the active shortcut legible over posts and the Race Line.
  // Idle handle labels remain depth-tested like the controls themselves.
  return (
    <sprite
      renderOrder={shortcut ? 1000 : 3}
      center={
        handle === "left"
          ? [1.18, 0.5]
          : handle
            ? [-48 / width, 0.5]
            : lift
              ? [0.5, -1.75]
              : [0.5, 0.5]
      }
      position={position}
      scale={[(width * 0.02475) / 96, 0.02475, 1]}
      raycast={() => null}
    >
      <spriteMaterial
        map={texture}
        sizeAttenuation={false}
        transparent
        depthTest={!!handle && !shortcut}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}
