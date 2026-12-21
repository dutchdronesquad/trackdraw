import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useEditor } from "@/store/editor";
import {
  trackCheck,
  locationOf,
  type Category,
  type Finding,
  type CheckReport,
} from "@/lib/track/track-check";
import type { PolylineShape } from "@/lib/types";
import { getDesignShapes } from "@/lib/track/design";
import type { TrackCanvasHandle } from "@/components/canvas/editor/TrackCanvas";
import type { TrackPreview3DHandle } from "@/components/canvas/editor/TrackPreview3D";

type Review = {
  report: CheckReport | null;
  margin: number;
  setMargin: (v: number) => void;
  active: boolean;
  current: Finding | null;
  filter: Category | "all";
  setFilter: (value: Category | "all") => void;
  getScroll: () => number;
  saveScroll: (top: number) => void;
  show: () => void;
  draw?: () => void;
  returnTo: () => string | null;
  leave: () => void;
  locate: (item: Finding) => void;
};
const Context = createContext<Review | null>(null);
export const useTrackCheck = () => useContext(Context);
export function TrackCheckProvider({
  children,
  enabled,
  canvas,
  preview,
  mobile,
  setSheet,
  draw,
}: {
  draw?: () => void;
  children: ReactNode;
  enabled: boolean;
  mobile: boolean;
  setSheet: (open: boolean) => void;
  canvas: React.RefObject<TrackCanvasHandle | null>;
  preview: React.RefObject<TrackPreview3DHandle | null>;
}) {
  const design = useEditor((s) => s.track.design);
  const version = useEditor((s) => s.ui.designLoadVersion);
  const [report, setReport] = useState<CheckReport | null>(null);
  const [margin, setMargin] = useState(0.75);
  const [review, setReview] = useState<"list" | Finding | null>(null);
  const [filter, setFilter] = useState<Review["filter"]>("all");
  const scroll = useRef(0);
  const lastId = useRef<string | null>(null);
  const bases = useRef(new Map<string, PolylineShape>());
  const [loaded, setLoaded] = useState(version);
  if (loaded !== version) {
    setLoaded(version);
    setReport(null);
    setReview(null);
    setFilter("all");
  }
  useEffect(() => {
    bases.current.clear();
    scroll.current = 0;
    lastId.current = null;
  }, [version]);
  useEffect(() => {
    if (!enabled) return;
    let idle: number | undefined;
    const run = () => {
      if (useEditor.getState().track.design !== design) return;
      const lines = getDesignShapes(design).filter(
        (s): s is PolylineShape => s.kind === "polyline"
      );
      const previous = bases.current;
      setReport(trackCheck(design, margin, previous));
      bases.current = new Map(
        lines.map((line) => [line.id, previous.get(line.id) ?? line])
      );
    };
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function")
        idle = window.requestIdleCallback(run, { timeout: 350 });
      else run();
    }, 150);
    return () => {
      window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [enabled, design, version, margin]);
  useEffect(
    () =>
      useEditor.subscribe((state, old) => {
        if (
          state.session.selection !== old.session.selection ||
          state.ui.activeTool !== old.ui.activeTool
        )
          setReview((current) => {
            if (
              current &&
              current !== "list" &&
              current.route &&
              state.ui.activeTool === "select" &&
              state.session.selection.length === 1 &&
              state.session.selection[0] === current.route.id
            )
              return current;
            return null;
          });
      }),
    []
  );
  const value = useMemo<Review>(() => {
    function show() {
      useEditor.getState().setSelection([]);
      setReview("list");
      if (mobile) setSheet(true);
    }
    return {
      report,
      margin,
      setMargin,
      active: !!review,
      current: review === "list" ? null : review,
      filter,
      setFilter,
      getScroll: () => scroll.current,
      saveScroll: (top) => {
        scroll.current = top;
      },
      show,
      draw,
      returnTo: () => lastId.current,
      leave: () => setReview(null),
      locate(item) {
        const editor = useEditor.getState();
        if (editor.ui.activeTool === "polyline") return;
        const shape =
          item.target && editor.track.design.shapeById[item.target.id];
        editor.setActiveTool("select");
        editor.setSelection(shape ? [shape.id] : []);
        editor.setVertexSelection(
          shape?.kind === "polyline" && item.waypoint !== undefined
            ? { shapeId: shape.id, idx: item.waypoint }
            : null
        );
        lastId.current = item.id;
        setReview(item);
        if (mobile) setSheet(false);
        if (!shape) return;
        const point = locationOf({ ...item, target: shape });
        if (point) canvas.current?.focusPoint?.(point.x, point.y);
        preview.current?.focusItem?.(shape.id);
      },
    };
  }, [report, margin, review, filter, mobile, setSheet, canvas, preview, draw]);
  useEffect(() => {
    if (!value.current) return;
    const back = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        document.querySelector("[role=dialog][data-state=open]")
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      value.show();
    };
    window.addEventListener("keydown", back, true);
    return () => window.removeEventListener("keydown", back, true);
  }, [value]);
  return (
    <Context.Provider value={enabled ? value : null}>
      {children}
    </Context.Provider>
  );
}
