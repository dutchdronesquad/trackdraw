import type { Stage as KonvaStage } from "konva/lib/Stage";
import { useCallback, useEffect, useRef, type RefObject } from "react";

type View = { x: number; y: number; scale: number };

const DURATION = 280;

/**
 * Moves the plan to another view. With `animate` it glides there, so you can
 * see where the plan goes. A touch or any other change of the view stops it.
 */
export function useViewGlide(
  stageRef: RefObject<KonvaStage | null>,
  syncTransform: () => void
) {
  const glide = useRef<{ frame: number; to: View } | null>(null);

  const stopGlide = useCallback(() => {
    if (glide.current) cancelAnimationFrame(glide.current.frame);
    glide.current = null;
  }, []);
  useEffect(() => stopGlide, [stopGlide]);

  /** Where the plan is, or where it will be once the glide ends. */
  const getTargetView = useCallback((): View => {
    const stage = stageRef.current;
    return (
      glide.current?.to ?? {
        x: stage?.x() ?? 0,
        y: stage?.y() ?? 0,
        scale: stage?.scaleX() ?? 1,
      }
    );
  }, [stageRef]);

  const moveView = useCallback(
    (to: View, animate = false) => {
      stopGlide();
      const stage = stageRef.current;
      if (!stage) return;
      const show = (view: View) => {
        stage.scale({ x: view.scale, y: view.scale });
        stage.position({ x: view.x, y: view.y });
        syncTransform();
      };
      if (
        !animate ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        getComputedStyle(stage.container()).visibility === "hidden"
      ) {
        show(to);
        return;
      }
      const from = { x: stage.x(), y: stage.y(), scale: stage.scaleX() };
      let last = from;
      let start: number | null = null;
      const run = (now: number) => {
        if (
          stage.x() !== last.x ||
          stage.y() !== last.y ||
          stage.scaleX() !== last.scale
        ) {
          glide.current = null;
          return;
        }
        start ??= now;
        const progress = Math.min(1, (now - start) / DURATION);
        const part = 1 - (1 - progress) ** 3;
        const mix = (a: number, b: number) => a + (b - a) * part;
        last =
          progress === 1
            ? to
            : {
                x: mix(from.x, to.x),
                y: mix(from.y, to.y),
                scale: mix(from.scale, to.scale),
              };
        show(last);
        glide.current =
          progress < 1 ? { frame: requestAnimationFrame(run), to } : null;
      };
      glide.current = { frame: requestAnimationFrame(run), to };
    },
    [stageRef, stopGlide, syncTransform]
  );

  return { getTargetView, moveView, stopGlide };
}
