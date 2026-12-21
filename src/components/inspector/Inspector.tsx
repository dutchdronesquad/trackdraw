import { useRouteSuggestion } from "@/components/editor/RouteSuggestion";
import { useTrackCheck } from "@/components/editor/TrackCheck";
import { TrackCheckPanel, CheckStrip } from "./TrackCheckPanel";
import { getShapeGroupId } from "@/lib/track/shape-groups";
import type { PolylineShape } from "@/lib/types";
import { ArrowLeft, PencilLine, Route } from "lucide-react";
import { InspectorRail, type InspectorPanel } from "./InspectorRail";
import { InspectorActionButton } from "@/components/inspector/InspectorActionButton";
import {
  InspectorScrollBody,
  InspectorPosition,
  useIsDesktopInspector,
} from "./views/layout";
import {
  GenerateRaceLine,
  SuggestedRoutePanel,
} from "./views/polyline/GenerateRaceLine";
import type { ItemFilters } from "./views/list-panel";
import {
  memo,
  useCallback,
  useRef,
  useMemo,
  useLayoutEffect,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { motion } from "framer-motion";
import {
  MultiInspectorView,
  ProjectLayoutInspectorView,
  SingleInspectorView,
} from "@/components/inspector/views";
import { SaveAsPresetDialog } from "@/components/editor/SaveAsPresetDialog";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import { cn } from "@/lib/utils";
import {
  useSessionActions,
  useTrackActions,
  useUiActions,
} from "@/store/actions";
import { useEditor } from "@/store/editor";
import { selectDesignShapes, selectSelectedShapes } from "@/store/selectors";
import { shapesToPreset } from "@/lib/planning/layout-presets";
import { useAccountPresetSync } from "@/store/useAccountPresetSync";
import { useSavePresetTrigger } from "@/store/save-preset-trigger";
import { useTranslations } from "use-intl";

export interface InspectorProps {
  collapsed?: boolean;
  onToggleInspector?: () => void;
  onDrawLine?: () => void;
  onResumeSelectedPath?: (shapeId: string) => void;
  mobileInline?: boolean;
}

function Inspector(props: InspectorProps) {
  const designId = useEditor((state) => state.track.design.id);
  return <InspectorNavigation key={designId} {...props} />;
}

// Keep only navigation state while collapsed. The canvas can update without
// a hidden inspector subscribing to shape edits or calculating a profile.
function InspectorNavigation({
  collapsed = false,
  onToggleInspector,
  ...props
}: InspectorProps) {
  const selection = useEditor((state) => state.session.selection);
  const drawing = useEditor((state) => state.ui.activeTool === "polyline");
  const selectedLineId = useEditor((state) => {
    const ids = state.session.selection;
    return ids.length === 1 &&
      state.track.design.shapeById[ids[0]]?.kind === "polyline"
      ? ids[0]
      : undefined;
  });
  // Object selection temporarily covers the current tab. An explicit line
  // selection starts a new route context, even when reselecting the same ID.
  const [nav, setNav] = useState<{
    selection: string[];
    panel: InspectorPanel;
    lineId?: string;
    drawing: boolean;
  }>(() => ({
    selection,
    panel: selectedLineId || drawing ? "race" : "project",
    lineId: selectedLineId,
    drawing,
  }));
  if (nav.selection !== selection || nav.drawing !== drawing) {
    setNav({
      selection,
      drawing,
      panel: selectedLineId || (drawing && !nav.drawing) ? "race" : nav.panel,
      lineId: selectedLineId ?? nav.lineId,
    });
  }
  const [filters, setFilters] = useState<ItemFilters>({
    query: "",
    viewFilter: "all",
  });
  const [positions] = useState(() => new Map<string, number>());
  const [sections] = useState(() => new Map<string, boolean>());
  const desktop = useIsDesktopInspector();
  const check = useTrackCheck();
  const suggestion = useRouteSuggestion();
  const activePanel = suggestion?.preview
    ? "race"
    : check?.active
      ? "check"
      : nav.panel;
  const content =
    collapsed ||
    (onToggleInspector && !desktop) ? null : suggestion?.preview ? (
      <SuggestedRoutePanel mobile={!!props.mobileInline} />
    ) : (
      <InspectorContent
        rail={!!onToggleInspector}
        sections={sections}
        {...props}
        panel={activePanel}
        lineId={nav.lineId}
        onPanelChange={(panel) => {
          if (panel === "check") check?.show();
          else {
            check?.leave();
            setNav({ ...nav, panel });
          }
        }}
        filters={filters}
        setFilters={setFilters}
        positions={positions}
        selection={selection}
        drawing={drawing}
      />
    );
  if (!onToggleInspector) return content;
  function openPanel(next: InspectorPanel) {
    if (suggestion?.preview && next !== "race") suggestion.discard();
    const objectSelected = selection.length > 0 && !selectedLineId;
    if (
      collapsed ||
      (next === activePanel && !objectSelected && !check?.current)
    ) {
      onToggleInspector?.();
      if (!collapsed) return;
    }
    if (next === "check") {
      check?.show();
      return;
    }
    check?.leave();
    const editor = useEditor.getState();
    setNav({ ...nav, panel: next });
    if (next === "race" && !drawing && !selectedLineId) {
      const design = editor.track.design;
      const line =
        (nav.lineId &&
          design.shapeById[nav.lineId]?.kind === "polyline" &&
          nav.lineId) ||
        design.shapeOrder.find(
          (id) => design.shapeById[id]?.kind === "polyline"
        );
      if (line) {
        editor.setActiveTool("select");
        editor.setSelection([line]);
        return;
      }
    }
    if (objectSelected) editor.setSelection([]);
  }
  return (
    <div className="flex h-full min-h-0 justify-end">
      {/* Only the shell slides. Unmount expensive controls immediately on close. */}
      <div
        aria-hidden={collapsed}
        className={cn(
          "border-border bg-card absolute inset-y-0 right-12 w-80 overflow-hidden border-l motion-safe:transition-[translate,opacity] motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]",
          collapsed &&
            "pointer-events-none translate-x-full opacity-0 motion-safe:duration-150"
        )}
      >
        {content}
      </div>
      <InspectorRail
        count={check ? (check.report?.issues.length ?? 0) : undefined}
        panel={activePanel}
        collapsed={collapsed}
        onOpen={openPanel}
        onToggle={onToggleInspector}
      />
    </div>
  );
}

function InspectorContent({
  rail,
  sections,
  panel,
  lineId,
  onPanelChange,
  filters,
  setFilters,
  positions,
  selection,
  drawing,
  onDrawLine,
  onResumeSelectedPath,
  mobileInline = false,
}: InspectorProps & {
  rail: boolean;
  sections: Map<string, boolean>;
  panel: InspectorPanel;
  lineId?: string;
  onPanelChange: (panel: InspectorPanel) => void;
  filters: ItemFilters;
  setFilters: (filters: ItemFilters) => void;
  positions: Map<string, number>;
  selection: string[];
  drawing: boolean;
}) {
  const t = useTranslations("inspector");
  const tCommon = useTranslations("common");
  usePerfMetric("render:Inspector");
  const design = useEditor((state) => state.track.design);
  const {
    updateShape,
    updateShapes,
    updateShapesCatalogType,
    setShapesLocked,
    updatePolylinePoint,
    insertPolylinePoint,
    removePolylinePoint,
    appendPolylinePoint,
    reversePolylinePoints,
    removeShapes,
    duplicateShapes,
    groupSelection,
    joinPolylines,
    closePolyline,
    setGroupName,
    ungroupSelection,
    updateField,
    updateDesignMeta,
    setMapReference,
    clearMapReference,
    setMapReferenceVisibility,
    setMapReferenceOpacity,
    setMapReferenceRotation,
    arrangeShapes,
    reorderShapes,
  } = useTrackActions();
  const { setSelection } = useSessionActions();
  const { setHoveredShapeId, setHoveredWaypoint, setActiveTool } =
    useUiActions();
  const designShapes = useEditor(selectDesignShapes);
  const selectedShapes = useEditor(selectSelectedShapes);
  const liveSelectedShapePatch = useEditor((state) =>
    state.session.selection.length === 1
      ? (state.ui.liveShapePatches[state.session.selection[0]] ?? null)
      : null
  );
  const count = selectedShapes.length;
  const selectedLine =
    count === 1 && selectedShapes[0].kind === "polyline"
      ? selectedShapes[0]
      : null;
  const lines = useMemo(
    () => designShapes.filter((shape) => shape.kind === "polyline"),
    [designShapes]
  );
  const check = useTrackCheck();
  const inContext = count > 0 && !selectedLine && panel !== "check";
  const remembered = lines.find((line) => line.id === lineId);
  const scrollKey = inContext
    ? "selection"
    : panel === "race"
      ? "race-" + (selectedLine?.id ?? "list")
      : panel;
  const bodyRef = useRef<HTMLDivElement>(null);
  const previous = useRef({ panel, inContext });
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = { panel, inContext };
    const body = bodyRef.current;
    if (
      !rail ||
      !body?.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    // Follow the rail vertically. Selection and Back move one level horizontally.
    const order = { project: 0, layout: 1, race: 2, check: 3 };
    const x = inContext === from.inContext ? 0 : inContext ? 12 : -12;
    const y = x ? 0 : Math.sign(order[panel] - order[from.panel]) * 10;
    if (!x && !y) return;
    const animation = body.animate(
      [
        { opacity: 0.35, transform: `translate(${x}px, ${y}px)` },
        { opacity: 1, transform: "translate(0, 0)" },
      ],
      { duration: 190, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
    return () => animation.cancel();
  }, [panel, inContext, rail]);

  const position = useMemo(
    () => ({ positions, key: scrollKey, sections }),
    [positions, scrollKey, sections]
  );
  const selectFromInspector = useCallback(
    (ids: string[]) => {
      if (ids.length && !drawing) setActiveTool("select");
      setSelection(ids);
    },
    [drawing, setActiveTool, setSelection]
  );
  function openTab(next: InspectorPanel) {
    onPanelChange(next);
    if (next === "race" && !selectedLine && !drawing) {
      const target = remembered ?? lines[0];
      if (target) selectFromInspector([target.id]);
    }
  }
  const returning = useRef(false);
  function back() {
    returning.current = true;
    selectFromInspector(
      panel === "race" && remembered && !getShapeGroupId(remembered)
        ? [remembered.id]
        : []
    );
  }
  const [saveAsPresetManuallyOpen, setSaveAsPresetManuallyOpen] =
    useState(false);
  const { addUserPreset, canSavePresets } = useAccountPresetSync();
  const { pending: savePresetPending, reset: resetSavePresetTrigger } =
    useSavePresetTrigger();
  const saveAsPresetOpen =
    saveAsPresetManuallyOpen || (savePresetPending && canSavePresets);
  const closeSaveAsPreset = useCallback(() => {
    setSaveAsPresetManuallyOpen(false);
    if (savePresetPending) resetSavePresetTrigger();
  }, [resetSavePresetTrigger, savePresetPending]);

  const handleSaveAsPreset = useCallback(
    (name: string) => {
      closeSaveAsPreset();
      const preset = shapesToPreset(selectedShapes, name, "");
      addUserPreset(preset);
    },
    [addUserPreset, closeSaveAsPreset, selectedShapes]
  );
  const activeTabIndicatorLayoutId = mobileInline
    ? "inspector-active-tab-mobile"
    : "inspector-active-tab-desktop";
  const tabRefs = useRef<Record<InspectorPanel, HTMLButtonElement | null>>({
    project: null,
    layout: null,
    race: null,
    check: null,
  });
  const tabItems: Array<{ id: InspectorPanel; label: string }> = [
    { id: "project", label: tCommon("labels.project") },
    { id: "layout", label: t("tabs.layout") },
    { id: "race", label: t("polyline.sectionTitle") },
    ...(check ? [{ id: "check" as const, label: t("trackCheck.short") }] : []),
  ];
  useLayoutEffect(() => {
    if (!inContext && returning.current) {
      (
        tabRefs.current[panel] ??
        document.getElementById("inspector-tab-" + panel)
      )?.focus({ preventScroll: true });
      returning.current = false;
    }
  }, [inContext, panel]);
  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentPanel: InspectorPanel
  ) => {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    event.preventDefault();
    const enabledPanels = tabItems.map((item) => item.id);
    const currentIndex = enabledPanels.indexOf(currentPanel);
    const nextPanel =
      event.key === "Home"
        ? enabledPanels[0]
        : event.key === "End"
          ? enabledPanels.at(-1)
          : event.key === "ArrowRight"
            ? enabledPanels[(currentIndex + 1) % enabledPanels.length]
            : enabledPanels[
                (currentIndex - 1 + enabledPanels.length) % enabledPanels.length
              ];

    if (!nextPanel) return;
    openTab(nextPanel);
    tabRefs.current[nextPanel]?.focus();
  };

  const target = selectedLine ?? remembered ?? lines[0];
  const generate =
    !drawing && (!lines.length || selectedLine || lines.length === 1) ? (
      <GenerateRaceLine shapes={designShapes} target={target} />
    ) : null;
  const linePicker =
    panel === "race" &&
    !inContext &&
    lines.map((line, i) => (
      <InspectorActionButton
        key={line.id}
        className="aria-pressed:border-brand-primary/40 aria-pressed:bg-brand-primary/10 w-full justify-start"
        onClick={() => selectFromInspector([line.id])}
        aria-pressed={selectedLine?.id === line.id}
      >
        <Route />
        <span className="truncate">
          {line.name?.trim() || t("polyline.sectionTitle") + " " + (i + 1)}
        </span>
      </InspectorActionButton>
    ));
  let selectionView: ReactNode = null;
  if (count > 1) {
    selectionView = (
      <MultiInspectorView
        mobileInline={mobileInline}
        selectedShapes={selectedShapes}
        selection={selection}
        duplicateShapes={duplicateShapes}
        groupSelection={groupSelection}
        joinPolylines={joinPolylines}
        removeShapes={removeShapes}
        setGroupName={setGroupName}
        setSelection={selectFromInspector}
        ungroupSelection={ungroupSelection}
        updateShapes={updateShapes}
        updateShapesCatalogType={updateShapesCatalogType}
        arrangeShapes={arrangeShapes}
        onSaveAsPreset={
          canSavePresets ? () => setSaveAsPresetManuallyOpen(true) : undefined
        }
      />
    );
  } else if (count === 1) {
    selectionView = (
      <SingleInspectorView
        linePicker={selectedLine && lines.length > 1 ? linePicker : undefined}
        generateAction={selectedLine && !drawing ? generate : undefined}
        linkedPoints={
          inContext ? (
            <LinkedWaypoints
              lines={lines}
              obstacleId={selection[0]}
              selectLine={selectFromInspector}
            />
          ) : undefined
        }
        mobileInline={mobileInline}
        shape={
          liveSelectedShapePatch
            ? ({
                ...selectedShapes[0],
                ...liveSelectedShapePatch,
              } as (typeof selectedShapes)[number])
            : selectedShapes[0]
        }
        updateShape={updateShape}
        setShapesLocked={setShapesLocked}
        updatePolylinePoint={updatePolylinePoint}
        insertPolylinePoint={insertPolylinePoint}
        removePolylinePoint={removePolylinePoint}
        appendPolylinePoint={appendPolylinePoint}
        reversePolylinePoints={reversePolylinePoints}
        closePolyline={closePolyline}
        duplicateShapes={duplicateShapes}
        removeShapes={removeShapes}
        setGroupName={setGroupName}
        setSelection={selectFromInspector}
        ungroupSelection={ungroupSelection}
        setHoveredWaypoint={setHoveredWaypoint}
        onResumeSelectedPath={onResumeSelectedPath}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {(!rail || (panel !== "race" && panel !== "check") || inContext) && (
        <div className="border-border/60 bg-card/96 px-4 py-3 lg:px-3 lg:py-2.5">
          <div className="border-border/60 flex items-center justify-between gap-2 border-b">
            {inContext ? (
              <InspectorActionButton
                className="mb-2 justify-start"
                onClick={back}
              >
                <ArrowLeft />
                <span className="truncate">
                  {t("tabs.back", {
                    tab: tabItems.find((item) => item.id === panel)!.label,
                  })}
                </span>
              </InspectorActionButton>
            ) : rail ? (
              <h2 className="flex h-9 items-center pb-2 text-sm font-semibold">
                {tabItems.find((item) => item.id === panel)?.label}
              </h2>
            ) : (
              <div
                role="tablist"
                aria-label={t("tabs.ariaLabel")}
                className="flex min-w-0 flex-1 items-center justify-between gap-1"
              >
                {tabItems.map((item) => (
                  <button
                    key={item.id}
                    ref={(node) => {
                      tabRefs.current[item.id] = node;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={panel === item.id}
                    aria-controls={
                      panel === item.id
                        ? `inspector-panel-${item.id}`
                        : undefined
                    }
                    id={`inspector-tab-${item.id}`}
                    tabIndex={panel === item.id ? 0 : -1}
                    onClick={() => openTab(item.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, item.id)}
                    className={cn(
                      "group focus-visible:ring-ring/40 relative -mb-px min-h-11 rounded-sm px-1 py-2.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-hidden",
                      panel === item.id
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground active:text-foreground"
                    )}
                  >
                    {panel === item.id ? (
                      <motion.span
                        layoutId={activeTabIndicatorLayoutId}
                        className="bg-foreground absolute inset-x-0 -bottom-px h-0.5 rounded-full"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 34,
                        }}
                      />
                    ) : null}
                    {item.label}
                    <span className="group-hover:bg-border pointer-events-none absolute inset-x-0 -bottom-px h-px bg-transparent transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <InspectorPosition.Provider value={position}>
        <div
          key={scrollKey}
          ref={bodyRef}
          role={inContext || rail ? "region" : "tabpanel"}
          id={inContext ? "inspector-selection" : `inspector-panel-${panel}`}
          aria-label={inContext ? t("tabs.selection") : undefined}
          aria-labelledby={inContext ? undefined : `inspector-tab-${panel}`}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {panel === "check" ? (
            check?.current ? (
              <>
                <CheckStrip />
                {selectionView}
              </>
            ) : (
              <TrackCheckPanel />
            )
          ) : inContext || (selectedLine && panel === "race") ? (
            selectionView
          ) : panel !== "race" ? (
            <ProjectLayoutInspectorView
              generateAction={!lines.length ? generate : undefined}
              mobileInline={mobileInline}
              panel={panel}
              design={design}
              shapes={designShapes}
              setSelection={selectFromInspector}
              updateField={updateField}
              updateDesignMeta={updateDesignMeta}
              setMapReference={setMapReference}
              clearMapReference={clearMapReference}
              setMapReferenceVisibility={setMapReferenceVisibility}
              setMapReferenceOpacity={setMapReferenceOpacity}
              setMapReferenceRotation={setMapReferenceRotation}
              removeShapes={removeShapes}
              setHoveredShapeId={setHoveredShapeId}
              filters={filters}
              onFiltersChange={setFilters}
              reorderShapes={reorderShapes}
            />
          ) : (
            <InspectorScrollBody mobileInline={mobileInline}>
              <div className="space-y-3 p-3">
                <h3 className="font-semibold">{t("polyline.sectionTitle")}</h3>
                {drawing ? (
                  <p className="text-muted-foreground text-sm">
                    {t("tabs.drawing")}
                  </p>
                ) : (
                  <>
                    {linePicker}
                    {onDrawLine && (
                      <InspectorActionButton
                        className="w-full"
                        onClick={onDrawLine}
                      >
                        <PencilLine />
                        {t("tabs.draw")}
                      </InspectorActionButton>
                    )}
                    {generate}
                  </>
                )}
              </div>
            </InspectorScrollBody>
          )}
        </div>
      </InspectorPosition.Provider>
      <SaveAsPresetDialog
        open={saveAsPresetOpen}
        shapeCount={selectedShapes.filter((s) => s.kind !== "polyline").length}
        pathCount={selectedShapes.filter((s) => s.kind === "polyline").length}
        onSave={handleSaveAsPreset}
        onCancel={closeSaveAsPreset}
      />
    </div>
  );
}

// Position previews change during dragging. Only inspect the links when
// the line data or the selected obstacle actually changes.
const LinkedWaypoints = memo(function LinkedWaypoints({
  lines,
  obstacleId,
  selectLine,
}: {
  lines: PolylineShape[];
  obstacleId: string;
  selectLine: (ids: string[]) => void;
}) {
  const t = useTranslations("inspector.polyline");
  const selectPoint = useEditor((state) => state.setVertexSelection);
  const links: ReactNode[] = [];
  lines.forEach((line, i) => {
    const name =
      lines.length === 1
        ? t("sectionTitle")
        : line.name?.trim() || t("sectionTitle") + " " + (i + 1);
    line.points.forEach((point, idx) => {
      if (point.passage?.obstacleId !== obstacleId) return;
      links.push(
        <InspectorActionButton
          key={line.id + ":" + idx}
          className="w-full justify-start"
          onClick={() => {
            selectLine([line.id]);
            selectPoint({ shapeId: line.id, idx });
          }}
        >
          <Route />
          <span className="truncate">
            {name} · {t("waypoint")} {idx + 1}
          </span>
        </InspectorActionButton>
      );
    });
  });
  return links.length ? <div className="space-y-1">{links}</div> : null;
});
export default memo(Inspector);
