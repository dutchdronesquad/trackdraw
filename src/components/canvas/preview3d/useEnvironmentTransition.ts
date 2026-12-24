import { useEditor } from "@/store/editor";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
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

export function useEnvironmentTransition(
  mode: PresentationMode,
  raceView?: string,
  // The camera itself flies between modes, so the picture must not dissolve.
  moving = false
) {
  const previousView = useRef(raceView);
  const transition = useRef<((duration: number) => void) | null>(null);
  const canvas = useThree((state) => state.gl.domElement);
  const pending = useRef<(() => void) | null>(null);

  useEffect(() => {
    let frame: HTMLCanvasElement | undefined;
    let animation: Animation | undefined;
    let raf = 0;
    function clear() {
      pending.current = null;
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

    // Capture before Fiber replaces the scenery or changes the pixel ratio.
    function capture(duration = 360) {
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
      frame = snapshot;
      canvas.after(snapshot);
      pending.current = () => {
        raf = requestAnimationFrame(() => {
          animation = snapshot.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration,
            easing: "ease-in-out",
            fill: "forwards",
          });
          animation.onfinish = clear;
          animation.oncancel = clear;
        });
      };
    }
    transition.current = capture;
    const unsubscribe = usePresentationStore.subscribe((next, prev) => {
      if (
        next.mode !== prev.mode &&
        !useEditor.getState().track.design.location
      )
        capture();
    });
    const unsubscribeLocation = useEditor.subscribe((next, prev) => {
      if (next.track.design.location?.id !== prev.track.design.location?.id)
        capture();
    });
    canvas.addEventListener("pointerdown", clear, true);
    canvas.addEventListener("wheel", clear, true);
    return () => {
      transition.current = null;
      unsubscribe();
      unsubscribeLocation();
      canvas.removeEventListener("pointerdown", clear, true);
      canvas.removeEventListener("wheel", clear, true);
      clear();
    };
  }, [canvas]);

  // Start the fade after the next WebGL draw, including first-use shader compilation.
  useFrame(() => {
    // At this point the retained drawing buffer still holds the previous
    // scene. Only user changes trigger a dissolve, never director cuts.
    const switching = previousView.current !== raceView;
    if (switching) {
      const enteringOrLeaving = !raceView || !previousView.current;
      previousView.current = raceView;
      if (!moving) transition.current?.(enteringOrLeaving ? 340 : 220);
    }
    if (
      !pending.current ||
      (!switching &&
        mode !==
          (useEditor.getState().track.design.location?.id ??
            usePresentationStore.getState().mode))
    )
      return;
    pending.current();
    pending.current = null;
  });
}
