import { useEffect, useMemo, useLayoutEffect } from "react";
import * as THREE from "three";

export function SceneLabel({
  label,
  position,
  width: w,
  shortcut,
  delta,
  dark = false,
  lift = false,
  handle,
}: {
  label: string;
  position: [number, number, number];
  width: number;
  delta?: number;
  dark?: boolean;
  shortcut?: { key: string; active: boolean };
  lift?: boolean;
  handle?: "below" | "right" | "tilt";
}) {
  const width = w + (shortcut ? 282 : 0);
  const { texture, draw } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = 96;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    function draw(
      text: string,
      isHandle: boolean,
      change?: number,
      key?: string,
      active?: boolean
    ) {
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
      const headingWidth = change ? 184 : w;
      ctx.fillText(text, headingWidth / 2, 50, headingWidth - 28);
      if (change) {
        ctx.fillStyle = light ? "#a14b05" : "#ffbd52";
        ctx.font = "600 49px sans-serif";
        ctx.fillText((change > 0 ? "+" : "") + change + "°", 265, 50, 152);
      }
      if (key) {
        ctx.fillStyle = active ? "#2563eb" : light ? "#e2e8f0" : "#334155";
        ctx.beginPath();
        ctx.roundRect(w, 16, 150, 64, 14);
        ctx.fill();
        ctx.fillStyle = active || dark ? "#fff" : "#334155";
        ctx.font = "600 48px sans-serif";
        ctx.fillText(key, w + 75, 50, 131);
        ctx.fillStyle = active
          ? dark
            ? "#93c5fd"
            : "#1d4ed8"
          : light
            ? "#475569"
            : "#cbd5e1";
        ctx.fillText("1°", w + 208, 50);
      }
      map.needsUpdate = true;
    }
    return { texture: map, draw };
  }, [w, width, dark]);
  useLayoutEffect(
    () => draw(label, !!handle, delta, shortcut?.key, shortcut?.active),
    [draw, label, handle, delta, shortcut?.key, shortcut?.active]
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const center: [number, number] =
    handle === "below"
      ? [0.5, 1.8]
      : handle === "tilt"
        ? [1.16, 1.34]
        : handle === "right"
          ? [-110 / width, 0.5]
          : lift
            ? [0.5, -1.75]
            : [0.5, 0.5];
  // The compass caption sits below the ground-level knob in screen space.
  // Depth testing it against the ground would clip the entire caption.
  return (
    <sprite
      renderOrder={handle === "below" ? 1000 : 3}
      center={center}
      position={position}
      scale={[(width * 0.02475) / 96, 0.02475, 1]}
      raycast={() => null}
    >
      <spriteMaterial
        map={texture}
        sizeAttenuation={false}
        transparent
        depthTest={!!handle && handle !== "below"}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}
