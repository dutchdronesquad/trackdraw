import { useEffect, useCallback } from "react";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { FlyCamera } from "../race-camera";

type Preview = {
  canvas: HTMLCanvasElement;
  camera: FlyCamera;
  /** Place in the lap to show, -1..1 like the timeline. */
  at: () => number;
  /** Shortest time between two pictures, in milliseconds. */
  every: number;
  drawn: number;
};

const previews = new Set<Preview>();
const wake = new Set<() => void>();

// A paused player uses Fiber's demand loop. Requests from the DOM timeline
// and camera tray need a frame even though nothing in the 3D tree changed.
export function usePausedFrames(paused: boolean, invalidate: () => void) {
  const refresh = useCallback(() => {
    if (!paused) return;
    for (const preview of previews) preview.drawn = -Infinity;
    invalidate();
  }, [paused, invalidate]);
  useEffect(() => {
    if (!paused) return;
    wake.add(invalidate);
    return () => {
      wake.delete(invalidate);
    };
  }, [paused, invalidate]);
  return refresh;
}

/** Keep a small canvas filled with the real scene from another camera or moment. */
export function showPreview(options: Omit<Preview, "drawn">) {
  const preview = { ...options, drawn: -Infinity };
  previews.add(preview);
  for (const request of wake) request();
  return () => void previews.delete(preview);
}

/**
 * Draws the picture that has waited longest into a corner of the main canvas,
 * just before the scene itself replaces it. Call it at most once per frame, so
 * a tray full of cameras costs one small render at a time.
 */
export function drawNextPreview(
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  size: { width: number; height: number },
  place: (preview: Preview) => void,
  paused = false
) {
  const now = performance.now();
  let next: Preview | undefined;
  for (const preview of previews)
    if (
      (paused
        ? preview.drawn === -Infinity
        : now - preview.drawn > preview.every) &&
      (!next || preview.drawn < next.drawn)
    )
      next = preview;
  if (!next) return false;
  next.drawn = now;
  const { width, height } = next.canvas;
  const source = gl.domElement;
  const context = next.canvas.getContext("2d");
  if (!context || source.width < width || source.height < height) return false;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  place(next);
  const ratio = gl.getPixelRatio();
  const shadows = gl.shadowMap.autoUpdate;
  gl.shadowMap.autoUpdate = false;
  gl.setViewport(0, 0, width / ratio, height / ratio);
  gl.setScissor(0, 0, width / ratio, height / ratio);
  gl.setScissorTest(true);
  gl.render(scene, camera);
  context.drawImage(
    source,
    0,
    source.height - height,
    width,
    height,
    0,
    0,
    width,
    height
  );
  gl.setScissorTest(false);
  gl.setViewport(0, 0, size.width, size.height);
  gl.shadowMap.autoUpdate = shadows;
  return true;
}
