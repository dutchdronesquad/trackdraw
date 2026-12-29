import { useRotationHint } from "@/store/handle-reading";
import { useObstacleMove } from "@/store/obstacle-move";
import { useEffect, useState } from "react";
import { useEditor } from "@/store/editor";
import { useUiActions } from "@/store/actions";
import { selectShapeRecordMap } from "@/store/selectors";
import VersionTag from "@/components/VersionTag";
import { useDeveloperMode } from "@/hooks/account/useDeveloperMode";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { findPresetById } from "@/lib/planning/layout-presets";
import { useUserPresets } from "@/store/user-presets";
import { formatFieldSize, formatMeasurement } from "@/lib/track/units";
import { getShapeGroupId, getShapeGroupName } from "@/lib/track/shape-groups";
import { getToolLabel, type Translate } from "@/lib/editor/tool-registry";
import { Magnet } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/AppTooltip";
import { useTranslations } from "use-intl";

function RotationHint() {
  const visible = useRotationHint((id) => id !== null);
  const t = useTranslations("editor.rotationHandle");
  return visible ? (
    <span className="text-foreground truncate">{t("fineHint")}</span>
  ) : null;
}

function MoveHint() {
  const hint = useObstacleMove(({ move, hover, blocker }) =>
    move?.dragging
      ? "cancelHint"
      : hover
        ? "dragHint"
        : blocker === "small"
          ? "zoomToMove"
          : blocker
            ? "orbitToMove"
            : null
  );
  const t = useTranslations("editor.moveHandle");
  return hint ? (
    <span className="text-foreground truncate">{t(hint)}</span>
  ) : null;
}

interface StatusBarProps {
  cursorPos?: { x: number; y: number } | null;
  snapActive?: boolean;
}

export default function StatusBar({ cursorPos, snapActive }: StatusBarProps) {
  const t = useTranslations("editor");
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const { enabled, toggle } = useDeveloperMode();
  const { unitSystem } = useMeasurementUnitSystem();
  const { toggleSnapEnabled } = useUiActions();
  const activeTool = useEditor((state) => state.ui.activeTool);
  const activePresetId = useEditor((state) => state.ui.activePresetId);
  const snapEnabled = useEditor((state) => state.ui.snapEnabled);
  const [highlight, setHighlight] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = useEditor.subscribe(
      ({ track }, { track: previous }) => {
        if (
          track.design.id !== previous.design.id ||
          track.design.location?.id === previous.design.location?.id
        )
          return;
        clearTimeout(timer);
        setHighlight(true);
        timer = setTimeout(() => setHighlight(false), 1800);
      }
    );
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);
  const field = useEditor((state) => state.track.design.field);
  const selection = useEditor((state) => state.session.selection);
  const selectionCount = selection.length;
  const shapeById = useEditor(selectShapeRecordMap);
  const zoom = useEditor((state) => state.ui.zoom);
  const userPresets = useUserPresets((state) => state.userPresets);
  const activePreset = findPresetById(activePresetId, userPresets);
  const selectedShapes = selection.map((id) => shapeById[id]).filter(Boolean);
  const selectedGroupIds = Array.from(
    new Set(
      selectedShapes
        .map((shape) => getShapeGroupId(shape))
        .filter((value): value is string => Boolean(value))
    )
  );
  const selectedGroupLabel =
    selectedGroupIds.length === 1
      ? (() => {
          const namedShape = selectedShapes.find(
            (shape) => getShapeGroupId(shape) === selectedGroupIds[0]
          );
          const groupName = namedShape ? getShapeGroupName(namedShape) : null;
          return groupName
            ? t("statusBar.groupNamed", { name: groupName })
            : t("statusBar.grouped");
        })()
      : selectedGroupIds.length > 1
        ? t("statusBar.groups", { count: selectedGroupIds.length })
        : null;
  const activeToolLabel =
    activeTool === "preset" && activePreset
      ? `${getToolLabel(activeTool, tShapes)}: ${activePreset.name}`
      : getToolLabel(activeTool, tShapes);

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-border bg-sidebar text-muted-foreground @container hidden items-center gap-3 border-t px-3 py-1.5 font-mono text-xs whitespace-nowrap select-none lg:flex"
    >
      <span className="text-foreground/80 max-w-36 truncate">
        {activeToolLabel}
      </span>
      <span className="text-muted-foreground/45">·</span>

      {/* Zoom */}
      <span>{Math.round(zoom * 100)}%</span>

      {/* Grid step — desktop only */}
      <span className="hidden @min-[660px]:contents">
        <span className="text-muted-foreground/45">·</span>
        <span>
          {formatMeasurement(field.gridStep, unitSystem, { precision: 1 })}
        </span>
        <span className="text-muted-foreground/45">·</span>
      </span>

      {/* Cursor position — desktop only */}
      <span className="hidden @min-[800px]:contents">
        {cursorPos ? (
          <span>
            {formatMeasurement(cursorPos.x, unitSystem, {
              precision: 1,
            })}
            ,{" "}
            {formatMeasurement(cursorPos.y, unitSystem, {
              precision: 1,
            })}
          </span>
        ) : (
          <span className="text-muted-foreground">
            — {unitSystem === "imperial" ? "ft" : "m"}
          </span>
        )}
      </span>

      {/* Snap indicator — desktop only */}
      <span className="text-muted-foreground/45">·</span>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={toggleSnapEnabled}
            className={cn(
              "pointer-events-auto inline-flex h-5 items-center gap-1 rounded px-1.5 text-[11px] transition-colors",
              snapEnabled
                ? "text-foreground/70 hover:bg-muted hover:text-foreground"
                : "hover:bg-muted text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-300"
            )}
            aria-pressed={snapEnabled}
          >
            <Magnet
              className={cn(
                "size-3",
                snapEnabled && snapActive
                  ? "text-green-700 dark:text-green-400"
                  : snapEnabled
                    ? "text-foreground/60"
                    : "text-amber-700 dark:text-amber-400"
              )}
            />
            <span>
              {snapEnabled
                ? snapActive
                  ? t("statusBar.snapActive")
                  : t("statusBar.snapOn")
                : t("statusBar.snapOff")}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6} className="max-w-64">
          <span className="block font-medium">
            {snapEnabled ? t("statusBar.snapIsOn") : t("statusBar.snapIsOff")}
          </span>
          <span className="mt-1 block opacity-80">
            {snapEnabled
              ? t("statusBar.snapOnDescription")
              : t("statusBar.snapOffDescription")}
          </span>
        </TooltipContent>
      </Tooltip>

      <div className="flex-1" />

      <RotationHint />
      <MoveHint />

      {/* Selection count */}
      {selectionCount > 0 && (
        <>
          <span className="text-foreground/75">
            {t("statusBar.selected", { count: selectionCount })}
          </span>
          {selectedGroupLabel && (
            <>
              <span className="text-muted-foreground/45">·</span>
              <span className="truncate text-sky-700 dark:text-sky-300">
                {selectedGroupLabel}
              </span>
            </>
          )}
          <span className="text-muted-foreground/45">·</span>
        </>
      )}

      {/* Field size — desktop only */}
      <span className="hidden @min-[660px]:contents">
        <span
          className={cn(
            "rounded px-1 motion-safe:transition-colors",
            highlight && "bg-brand-primary/30 text-foreground"
          )}
        >
          {formatFieldSize(field.width, field.height, unitSystem)}
        </span>
        <span className="text-muted-foreground/45">·</span>
      </span>

      {process.env.NODE_ENV !== "production" && (
        <>
          <button
            type="button"
            onClick={toggle}
            className="text-muted-foreground hover:text-foreground hover:bg-muted pointer-events-auto inline-flex h-5 items-center rounded px-1.5 text-[11px] transition-colors"
          >
            {enabled ? t("statusBar.devOn") : t("statusBar.dev")}
          </button>
          <span className="text-muted-foreground/45">·</span>
        </>
      )}

      <VersionTag className="text-muted-foreground hover:text-foreground border-0 bg-transparent p-0 text-[11px]" />
    </div>
  );
}
