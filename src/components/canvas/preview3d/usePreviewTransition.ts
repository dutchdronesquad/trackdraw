import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type RefObject } from "react";
import {
  usePresentationStore,
  type PresentationMode,
} from "@/store/presentation";

function captureFrame(source: HTMLCanvasElement, previous?: HTMLCanvasElement) {
  // Bound the temporary bitmap on high-DPI displays.
  const scale = Math.min(1, 1920 / Math.max(source.width, source.height));
  const frame = document.createElement("canvas");
  frame.width = Math.max(1, Math.round(source.width * scale));
  frame.height = Math.max(1, Math.round(source.height * scale));
  const context = frame.getContext("2d");
  if (!context) return;
  context.drawImage(source, 0, 0, frame.width, frame.height);
  // A second choice mid-fade should start from the visible blend.
  if (previous) {
    context.globalAlpha = Number(getComputedStyle(previous).opacity);
    context.drawImage(previous, 0, 0, frame.width, frame.height);
  }
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  return frame;
}

export type CameraTransition = {
  start: () => void;
  active: () => boolean;
  cancel: () => void;
};

export function usePreviewTransition(
  mode: PresentationMode,
  cameraTransitionRef: RefObject<CameraTransition | null>
) {
  const canvas = useThree((state) => state.gl.domElement);
  const pending = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    let frame: HTMLCanvasElement | undefined;
    let cameraFade = false;
    let animation: Animation | undefined;
    let raf = 0;
    function clear() {
      pending.current = null;
      cameraFade = false;
      cancelAnimationFrame(raf);
      if (animation) {
        animation.onfinish = null;
        animation.oncancel = null;
        animation.cancel();
      }
      animation = undefined;
      frame?.remove();
      frame = undefined;
    }

    function start(kind: "camera" | "environment") {
      if (
        !canvas.width ||
        !canvas.height ||
        !canvas.clientWidth ||
        !canvas.clientHeight ||
        !canvas.animate ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        clear();
        return;
      }
      const snapshot = captureFrame(canvas, frame);
      clear();
      if (!snapshot) return;
      cameraFade = kind === "camera";
      frame = snapshot;
      canvas.after(snapshot);
      pending.current = () => {
        raf = requestAnimationFrame(() => {
          animation = snapshot.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: cameraFade ? 320 : 360,
            easing: "ease-in-out",
            fill: "forwards",
          });
          animation.onfinish = clear;
          animation.oncancel = clear;
        });
      };
    }

    // Keep ownership outside the lazy drone camera so its exit fade survives unmount.
    cameraTransitionRef.current = {
      start: () => start("camera"),
      active: () => cameraFade,
      cancel: clear,
    };
    const unsubscribe = usePresentationStore.subscribe((next, prev) => {
      if (next.mode !== prev.mode) start("environment");
    });
    canvas.addEventListener("pointerdown", clear, true);
    canvas.addEventListener("wheel", clear, true);
    return () => {
      cameraTransitionRef.current = null;
      unsubscribe();
      canvas.removeEventListener("pointerdown", clear, true);
      canvas.removeEventListener("wheel", clear, true);
      clear();
    };
  }, [canvas, cameraTransitionRef]);

  // Start the fade after the next WebGL draw, including first-use shader compilation.
  useFrame(() => {
    if (!pending.current || mode !== usePresentationStore.getState().mode)
      return;
    pending.current();
    pending.current = null;
  });
}
