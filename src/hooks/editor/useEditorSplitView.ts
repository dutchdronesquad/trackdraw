import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const STORAGE_KEY = "trackdraw.editorSplitRatio";
const DEFAULT_RATIO = 50;

const MIN_PANE_WIDTH = 400;

export function useEditorSplitView(enabled: boolean, mobile = false) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [requested, setRequested] = useState(false);
  const [preferredRatio, setPreferredRatio] = useState(DEFAULT_RATIO);
  // Narrow desktop canvases can use the same stacked panes as phones.
  const stacked = mobile
    ? width < 600
    : width > 0 && width < MIN_PANE_WIDTH * 2;
  const layout = stacked ? "rows" : mobile ? "columns" : "desktop";
  const [stackedRatio, setStackedRatio] = useState(45);
  const available = enabled && (mobile || width > 0);
  const minRatio =
    mobile || stacked
      ? 32
      : available
        ? Math.ceil((MIN_PANE_WIDTH / width) * 100)
        : 40;
  const maxRatio = 100 - minRatio;
  const clamp = (value: number) =>
    Math.min(maxRatio, Math.max(minRatio, value));
  const ratio =
    layout === "rows"
      ? stackedRatio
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
    if (stacked) {
      canvasRef.current?.style.removeProperty("--divider-preview");
      setStackedRatio(next);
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
        // In stacked view preview only the grip, so both canvases resize once on release.
        canvasRef.current?.style.setProperty(
          stacked ? "--divider-preview" : "--editor-split-ratio",
          `${next}%`
        );
        return next;
      },
      commit,
      reset: () => commit(stacked ? 45 : DEFAULT_RATIO),
    },
  ] as const;
}
