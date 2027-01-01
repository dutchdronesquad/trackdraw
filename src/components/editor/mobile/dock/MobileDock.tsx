import {
  Box,
  Layers,
  List,
  Map as MapIcon,
  Menu,
  PencilLine,
  Plus,
  Redo2,
  Scan,
  Spline,
  Undo2,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useTranslations } from "use-intl";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { CheckStrip } from "@/components/inspector/TrackCheckPanel";
import { DOCK_SPACE, getDockMode } from "@/lib/editor/mobile/dock-mode";
import { cn } from "@/lib/utils";
import { useEditor } from "@/store/editor";
import { useMobileDock } from "@/store/mobile-dock";
import { selectPrimaryPolyline, selectSelectedShapes } from "@/store/selectors";
import { DrawPanel } from "./DrawPanel";
import { LinePanel } from "./LinePanel";
import { MultiPanel } from "./MultiPanel";
import { ObstaclePanel } from "./ObstaclePanel";
import { DockAction } from "./parts";
import { PlacePanel } from "./PlacePanel";
import type { DockControls } from "./types";
import { useSheetMotion } from "./use-sheet-motion";

const float =
  "border-border bg-card text-foreground focus-visible:ring-ring flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold shadow-sm outline-none focus-visible:ring-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-200";

/**
 * The only toolbar of the mobile editor. It shows five fixed tools at rest and
 * changes to the controls of whatever is selected, being drawn or placed.
 */
export function MobileDock({
  controls: shell,
  multiSelect,
  inspectorOpen,
  canRedo,
  redo,
  fitView,
}: {
  controls: DockControls;
  multiSelect: boolean;
  inspectorOpen: boolean;
  canRedo: boolean;
  redo: () => void;
  fitView: () => void;
}) {
  const t = useTranslations("editor.mobileDock");
  const activeTool = useEditor((state) => state.ui.activeTool);
  const selected = useEditor(selectSelectedShapes);
  const { mapDrag, viewMoved, expanded, panel, cover, setCover } =
    useMobileDock();
  const check = useTrackCheck();
  const root = useRef<HTMLElement>(null);
  const [low, setLow] = useState(false);
  const [undone, setUndone] = useState(false);
  const { side } = shell;
  const { settle, hold, release } = useSheetMotion(root, side);
  const mode = getDockMode({ activeTool, multiSelect, selected });

  // Another selection starts with its main control again.
  useEffect(
    () =>
      useEditor.subscribe((state, old) => {
        const from = old.session.selection,
          to = state.session.selection;
        if (
          state.ui.activeTool === old.ui.activeTool &&
          from.length === to.length &&
          from.every((id, i) => id === to[i])
        )
          return;
        useMobileDock.setState({ panel: null, expanded: false });
        // A waypoint or segment cannot stay active without its line.
        const { vertexSelection: vertex, segmentSelection: segment } = state.ui;
        if (vertex && !to.includes(vertex.shapeId))
          state.setVertexSelection(null);
        if (segment && !to.includes(segment.shapeId))
          state.setSegmentSelection(null);
        setLow(false);
        setUndone(false);
      }),
    []
  );
  useEffect(
    () => () =>
      useMobileDock.setState({
        panel: null,
        expanded: false,
        mapDrag: false,
        cover: { bottom: 0, right: 0 },
      }),
    []
  );

  // Tell the canvas how much of it the sheet covers, so it can keep the
  // selection in view.
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const style = getComputedStyle(element);
      setCover(
        side
          ? {
              bottom: 0,
              right: Math.max(
                0,
                element.offsetWidth -
                  (parseFloat(style.paddingRight) || 0) -
                  DOCK_SPACE.right
              ),
            }
          : {
              bottom: Math.max(
                0,
                element.offsetHeight -
                  (parseFloat(style.paddingBottom) || 0) -
                  DOCK_SPACE.bottom
              ),
              right: 0,
            }
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      measure();
      settle();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [side, setCover, settle]);

  // History only stores the project. Keep working on the same item after a
  // step back when it still exists.
  const step = (run: () => void, back: boolean) => {
    const { session, ui } = useEditor.getState();
    const dock = useMobileDock.getState();
    run();
    if (ui.activeTool === "polyline") return;
    const editor = useEditor.getState();
    const { shapeById } = editor.track.design;
    const kept = session.selection.filter((id) => shapeById[id]);
    if (kept.length) editor.setSelection(kept);
    const vertex = ui.vertexSelection;
    const line = vertex && shapeById[vertex.shapeId];
    if (line?.kind === "polyline" && line.points[vertex!.idx])
      editor.setVertexSelection(vertex);
    if (kept.length)
      useMobileDock.setState({ panel: dock.panel, expanded: dock.expanded });
    setUndone(back);
  };
  const controls: DockControls = {
    ...shell,
    undo: () => step(shell.undo, true),
  };

  // Swipe the top of the sheet: down shows more of the map, up shows the list.
  const swipe = useRef<{
    pointer: number;
    y: number;
    /** Height that goes away when the sheet goes down one step. */
    room: number;
  } | null>(null);
  const moveSwipe = (event: PointerEvent) => {
    const start = swipe.current;
    // In landscape the edge moves sideways, so it cannot follow this swipe.
    if (side || start?.pointer !== event.pointerId) return;
    const distance = event.clientY - start.y;
    const free = Math.max(0, Math.min(start.room, distance));
    // Past its range the sheet gives way a little, up to 24 pixels.
    const extra = distance - free;
    hold(free + (24 * extra) / (Math.abs(extra) + 60));
  };
  const endSwipe = (event: PointerEvent) => {
    const start = swipe.current;
    if (start?.pointer !== event.pointerId) return;
    swipe.current = null;
    release();
    const distance = event.clientY - start.y;
    if (event.type !== "pointerup" || Math.abs(distance) < 22) return;
    const dock = useMobileDock.getState();
    if (distance > 0) {
      if (dock.expanded) dock.setExpanded(false);
      else setLow(true);
    } else if (low) setLow(false);
    else dock.setExpanded(true);
  };

  let content;
  if (mode === "draw") content = <DrawPanel controls={controls} />;
  else if (mode === "place") content = <PlacePanel controls={controls} />;
  else if (mode === "multi")
    content = <MultiPanel selected={selected} controls={controls} />;
  else if (mode === "line" && selected[0].kind === "polyline")
    content = (
      <LinePanel key={selected[0].id} line={selected[0]} controls={controls} />
    );
  else if (mode === "obstacle" && selected[0].kind !== "polyline")
    content = (
      <ObstaclePanel
        key={selected[0].id}
        shape={selected[0]}
        controls={controls}
      />
    );
  else content = <RestingDock controls={controls} />;

  return (
    <section
      ref={root}
      aria-label={t("label")}
      data-plan-tools=""
      data-dock={side ? "side" : "bottom"}
      data-low={low && !expanded && !panel}
      className={cn(
        "group/dock text-card-foreground fixed inset-x-0 bottom-0 z-30 border-t border-transparent pb-[env(safe-area-inset-bottom)] select-none motion-safe:transition-transform motion-safe:duration-250 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]",
        "dock-side:inset-y-0 dock-side:left-auto dock-side:border-t-0 dock-side:border-l dock-side:pt-[env(safe-area-inset-top)] dock-side:pr-[env(safe-area-inset-right)]",
        mapDrag && "pointer-events-none"
      )}
      // Only the title stays while something moves on the map.
      style={
        mapDrag
          ? {
              transform: side
                ? `translateX(${cover.right}px)`
                : `translateY(${Math.max(0, cover.bottom - 20)}px)`,
            }
          : undefined
      }
      onPointerDown={(event) => {
        const target = event.target as Element;
        if (
          event.isPrimary &&
          target.closest("[data-dock-header]") &&
          !target.closest("button")
        )
          swipe.current = {
            pointer: event.pointerId,
            y: event.clientY,
            room:
              root.current?.querySelector<HTMLElement>(
                expanded ? "[data-dock-details]" : "[data-dock-control]"
              )?.offsetHeight ?? 0,
          };
      }}
      onPointerMove={moveSwipe}
      onPointerUp={endSwipe}
      onPointerCancel={endSwipe}
    >
      {/* Reaches below the screen, so no gap shows while the edge moves. */}
      <div
        aria-hidden
        data-dock-edge=""
        className="bg-card border-border after:bg-card dock-side:-top-px dock-side:bottom-0 dock-side:-left-px dock-side:rounded-none dock-side:border-t-0 dock-side:border-l dock-side:after:inset-y-0 dock-side:after:left-full dock-side:after:h-auto dock-side:after:w-dvw absolute inset-x-0 -top-px bottom-0 -z-10 rounded-t-2xl border-t shadow-[0_-4px_20px_rgb(15_23_42/0.07)] after:absolute after:inset-x-0 after:top-full after:h-dvh"
      />
      <div
        data-dock-edge=""
        className="dock-side:inset-x-auto dock-side:right-full dock-side:bottom-0 dock-side:mr-3 dock-side:flex-col-reverse dock-side:gap-2 pointer-events-none absolute inset-x-3 bottom-full mb-3 flex justify-between"
      >
        {undone && canRedo && !mapDrag ? (
          <button
            type="button"
            className={cn(float, "pointer-events-auto px-3.5")}
            onClick={() => step(redo, true)}
          >
            <Redo2 aria-hidden className="size-4.5" />
            {t("redo")}
          </button>
        ) : (
          <span />
        )}
        {viewMoved && !mapDrag && controls.tab === "2d" && (
          <button
            type="button"
            aria-label={t("fit")}
            className={cn(float, "pointer-events-auto w-11 self-end")}
            onClick={fitView}
          >
            <Scan aria-hidden className="size-5" />
          </button>
        )}
      </div>
      {check?.current && !inspectorOpen && (
        <div
          data-dock-edge=""
          className="border-border dock-side:w-70 border-b px-1"
        >
          <CheckStrip mobile />
        </div>
      )}
      <div
        key={mode}
        data-dock-body=""
        className={cn(
          "motion-safe:animate-in motion-safe:fade-in-0 dock-side:h-full dock-side:max-w-none dock-side:overflow-y-auto mx-auto flex w-full max-w-2xl flex-col motion-safe:duration-200",
          mode === "idle" ? "dock-side:w-18" : "dock-side:w-70"
        )}
      >
        {content}
      </div>
    </section>
  );
}

function RestingDock({ controls }: { controls: DockControls }) {
  const t = useTranslations("editor.mobileDock");
  const line = useEditor(selectPrimaryPolyline);
  const issues = useTrackCheck()?.report?.issues.length ?? 0;
  const { side, tab } = controls;
  const action =
    "dock-side:h-auto dock-side:min-h-11 dock-side:w-full dock-side:gap-0.5";
  return (
    <nav
      aria-label={t("label")}
      className="dock-side:h-full dock-side:flex-col dock-side:justify-center dock-side:gap-0.5 dock-side:px-1 dock-side:py-1 flex h-15 items-center gap-1 px-2"
    >
      {side && controls.openMenu && (
        <DockAction
          className={action}
          icon={Menu}
          label={t("menu")}
          onClick={controls.openMenu}
        />
      )}
      <DockAction
        className={action}
        icon={Undo2}
        label={t("undo")}
        disabled={!controls.canUndo}
        onClick={controls.undo}
      />
      <DockAction
        className={action}
        icon={line ? Spline : PencilLine}
        label={t(line ? "line" : "draw")}
        onClick={() =>
          line
            ? useEditor.getState().setSelection([line.id])
            : controls.startDrawing()
        }
      />
      <div className="flex flex-1 justify-center">
        <button
          type="button"
          aria-label={t("add")}
          onClick={controls.openCatalog}
          className="bg-brand-primary-solid focus-visible:ring-ring dock-side:size-11 grid size-12 cursor-pointer place-items-center rounded-[14px] text-white outline-none focus-visible:ring-2 focus-visible:ring-offset-2 motion-safe:transition-transform motion-safe:active:scale-95"
        >
          <Plus aria-hidden className="size-6.5" strokeWidth={2.2} />
        </button>
      </div>
      <DockAction
        className={action}
        icon={List}
        label={t("track")}
        onClick={() => {
          if (!line) return controls.openInspector();
          useEditor.getState().setSelection([line.id]);
          useMobileDock.getState().setExpanded(true);
        }}
      >
        {issues > 0 && (
          <span
            aria-label={t("raceLine.check", { count: issues })}
            className="absolute top-0.5 left-1/2 ml-1.5 min-w-4 rounded-full bg-amber-400 px-1 text-center text-[10px] leading-4 font-semibold text-slate-950 tabular-nums"
          >
            {issues}
          </span>
        )}
      </DockAction>
      <DockAction
        className={action}
        icon={Layers}
        label={t("view")}
        onClick={controls.openView}
      />
      {side && (
        <DockAction
          className={action}
          icon={tab === "2d" ? Box : MapIcon}
          label={tab === "2d" ? "3D" : "2D"}
          aria-label={t(tab === "2d" ? "show3d" : "show2d")}
          onClick={controls.toggleView}
        />
      )}
    </nav>
  );
}
