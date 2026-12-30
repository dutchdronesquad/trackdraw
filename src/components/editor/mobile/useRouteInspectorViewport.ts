import { useLayoutEffect, useState } from "react";

export function useRouteInspectorViewport(open: boolean) {
  const [viewport, setViewport] = useState<{
    top: number;
    height: number;
    bottom: number;
  }>();
  useLayoutEffect(() => {
    if (!open) return;
    const visual = window.visualViewport;
    function resize() {
      const available = visual?.height ?? window.innerHeight;
      const bottom = Math.max(
        0,
        window.innerHeight - available - (visual?.offsetTop ?? 0)
      );
      const height = Math.round(available * 0.44);
      setViewport({
        height,
        bottom,
        top: window.innerHeight - bottom - height,
      });
    }
    resize();
    visual?.addEventListener("resize", resize);
    visual?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    return () => {
      visual?.removeEventListener("resize", resize);
      visual?.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
    };
  }, [open]);
  return open ? viewport : undefined;
}
