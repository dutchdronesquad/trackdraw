import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const STORAGE_KEY = "trackdraw.editorSplitRatio";
const DEFAULT_RATIO = 50;
const MIN_WORKSPACE_WIDTH = 1000;
const MIN_PANE_WIDTH = 400;

export function useEditorSplitView(enabled: boolean, mobile = false) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [requested, setRequested] = useState(false);
  const [preferredRatio, setPreferredRatio] = useState(DEFAULT_RATIO);
  const layout = !mobile ? "desktop" : width >= 600 ? "columns" : "rows";
  const [phoneRatio, setPhoneRatio] = useState(45);
  const available = enabled && (mobile || width >= MIN_WORKSPACE_WIDTH);
  const minRatio = mobile
    ? 32
    : available
      ? Math.ceil((MIN_PANE_WIDTH / width) * 100)
      : 40;
  const maxRatio = 100 - minRatio;
  const clamp = (value: number) =>
    Math.min(maxRatio, Math.max(minRatio, value));
  const ratio =
    layout === "rows"
      ? phoneRatio
      : layout === "columns"
        ? 50
        : clamp(preferredRatio);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!enabled || !canvas) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [enabled]);

  useLayoutEffect(() => {
    canvasRef.current?.style.setProperty("--editor-split-ratio", `${ratio}%`);
    canvasRef.current?.style.removeProperty("--divider-preview");
  }, [ratio, layout]);

  const open = useCallback(() => {
    if (mobile) {
      setRequested(true);
      return;
    }
    try {
      const saved = Number(window.localStorage.getItem(STORAGE_KEY));
      if (Number.isFinite(saved) && saved > 0 && saved < 100) {
        setPreferredRatio(saved);
      }
    } catch {
      // The layout still works if browser storage is restricted.
    }
    setRequested(true);
  }, [mobile]);

  function commit(value: number) {
    const next = clamp(value);
    canvasRef.current?.style.setProperty("--editor-split-ratio", `${next}%`);
    if (mobile) {
      canvasRef.current?.style.removeProperty("--divider-preview");
      setPhoneRatio(next);
      return;
    }
    setPreferredRatio(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Keep the in-memory preference if browser storage is restricted.
    }
  }

  return [
    canvasRef,
    {
      layout,
      active: available && requested,
      available,
      open,
      minRatio,
      maxRatio,
      ratio,
      setRequested,
      resize(value: number) {
        const next = clamp(value);
        // On phones preview only the grip, so both canvases resize once on release.
        canvasRef.current?.style.setProperty(
          mobile ? "--divider-preview" : "--editor-split-ratio",
          `${next}%`
        );
        return next;
      },
      commit,
      reset: () => commit(mobile ? 45 : DEFAULT_RATIO),
    },
  ] as const;
}
