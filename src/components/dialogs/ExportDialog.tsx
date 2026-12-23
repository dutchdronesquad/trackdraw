import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FpvExportCameraSettings,
  FpvExportDuration,
} from "@/components/canvas/preview3d/fpv-settings-controls";
import { useFpvSettings } from "@/store/fpv-settings";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PolylineShape } from "@/lib/types";
import {
  SidebarDialog,
  type SidebarDialogNavItem,
} from "@/components/SidebarDialog";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { buildStoredSharePath } from "@/lib/share";
import { serializeDesign } from "@/lib/track/design";
import { downloadJsonFile } from "@/lib/export/download-json";
import { useEditor } from "@/store/editor";
import {
  DEFAULT_FLYTHROUGH_QUALITY,
  FLYTHROUGH_QUALITIES,
  type FlythroughProgress,
  type FlythroughQuality,
  type FlythroughTheme,
} from "@/lib/export/shared";
import { cn } from "@/lib/utils";
import { usePersistentBoolean } from "@/hooks/usePersistentBoolean";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import type { TrackCanvasHandle } from "@/components/canvas/editor/TrackCanvas";
import {
  AlertTriangle,
  Camera,
  Scan,
  Database,
  Download,
  FileText,
  FlaskConical,
  Globe,
  ImageIcon,
  Loader2,
  Moon,
  Sun,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import type { TrackPreview3DHandle } from "@/components/canvas/editor/TrackPreview3D";
import {
  usePlanningGrid,
  usePresentationStore,
  isIndoor,
  useEnvironmentMode,
  useSceneryQuality,
} from "@/store/presentation";
import { useIsTouchDevice } from "@/hooks/use-mobile";
import { useTheme } from "@/hooks/useTheme";
import { useLocale, useTranslations } from "use-intl";
import type { Translate } from "@/lib/editor/tool-registry";
import {
  classifyProductExportFailure,
  trackProductEvent,
  type ProductEventExportFormat,
} from "@/lib/product-events";
import { defaultLocale, isValidLocale } from "@/lib/i18n/locales";

export interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canvasRef: React.RefObject<TrackCanvasHandle | null>;
  preview3DRef?: React.RefObject<TrackPreview3DHandle | null>;
  activeTab?: "2d" | "3d";
  onRequest3DView?: (options?: { closeExport?: boolean }) => void;
  projectId?: string | null;
}

type Theme = FlythroughTheme;
type ExportCategoryId =
  "visuals" | "raceDay" | "projectData" | "motion" | "simulatorLab";
type ExportFormatId =
  | "png"
  | "svg"
  | "render3d"
  | "racePack"
  | "json"
  | "mp4"
  | "velocidrone"
  | "viewerSnapshot";

function getProductEventExportFormat(
  format: ExportFormatId
): ProductEventExportFormat {
  if (format === "render3d") return "render_3d";
  if (format === "racePack") return "race_pack";
  if (format === "viewerSnapshot") return "viewer_snapshot";
  return format;
}

type ExportFormat = {
  id: ExportFormatId;
  category: ExportCategoryId;
  ext: string;
  fileExtension: string;
  label: string;
  color: string;
  icon: React.ReactNode;
  description: string;
  busyId: string;
  showTheme?: boolean;
  showRouteNumbers?: boolean;
};

type ExportReadiness = {
  status: "blocked" | "warning";
  message: string;
};

const DEFAULT_SELECTED_FORMAT_BY_CATEGORY: Record<
  ExportCategoryId,
  ExportFormatId
> = {
  visuals: "png",
  raceDay: "racePack",
  projectData: "json",
  motion: "mp4",
  simulatorLab: "velocidrone",
};

async function exportPngFile(
  ...args: Parameters<typeof import("@/lib/export/exportPng").exportPng>
) {
  const { exportPng } = await import("@/lib/export/exportPng");
  return exportPng(...args);
}

async function exportSvgFile(
  ...args: Parameters<typeof import("@/lib/export/exportSvg").exportSvg>
) {
  const { exportSvg } = await import("@/lib/export/exportSvg");
  return exportSvg(...args);
}

async function exportVelocidroneFile(
  ...args: Parameters<
    typeof import("@/lib/export/exportVelocidroneTrk").exportVelocidroneTrk
  >
) {
  const { exportVelocidroneTrk } =
    await import("@/lib/export/exportVelocidroneTrk");
  return exportVelocidroneTrk(...args);
}

function formatDateStamp(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDuration(seconds: number) {
  const roundedSeconds = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(roundedSeconds / 3600);
  const minutes = Math.floor((roundedSeconds % 3600) / 60);
  const secs = roundedSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function getFlythroughStatusText(
  progress: FlythroughProgress,
  startedAt: number | null
) {
  const percent = Math.round(progress.progress * 100);
  if (progress.progress <= 0.01 || startedAt === null) {
    return `${percent}%`;
  }

  const elapsedSeconds = (Date.now() - startedAt) / 1000;
  const remainingSeconds = Math.max(
    0,
    (elapsedSeconds / progress.progress) * (1 - progress.progress)
  );

  return `${percent}% - ${formatDuration(remainingSeconds)} left`;
}

function sanitizeFilenameStem(
  value: string,
  fallback: string,
  extension?: string
) {
  const extensionSuffix = extension ? `.${extension.toLowerCase()}` : "";
  const withoutExtension =
    extensionSuffix && value.toLowerCase().endsWith(extensionSuffix)
      ? value.slice(0, -extensionSuffix.length)
      : value;
  const sanitized = (withoutExtension.trim() || fallback)
    .replace(/[^a-z0-9-_]+/gi, "_")
    .replace(/^_+|_+$/g, "");

  return sanitized || fallback;
}

function ExportFormatChoice({
  format,
  selected,
  onSelect,
}: {
  format: ExportFormat;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-center transition-colors",
        "md:min-h-14 md:flex-row md:items-center md:gap-3 md:px-3 md:py-2.5 md:text-left",
        selected ? "bg-muted/60" : "hover:bg-muted/30"
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          format.color
        )}
      >
        {format.icon}
      </span>
      <span className="flex max-w-full min-w-0 flex-col items-center gap-1 md:max-w-none md:flex-1 md:flex-row md:items-center md:gap-2">
        <span className="text-foreground w-full truncate text-xs font-medium md:w-auto md:text-sm">
          {format.label}
        </span>
        <span
          className={cn(
            "shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide",
            format.color
          )}
        >
          {format.ext}
        </span>
      </span>
    </button>
  );
}

type LoopOption = {
  allowed: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
};
function ExportSettingsPanel({
  format,
  busy,
  readiness,
  filenameStem,
  exportTheme,
  includeObstacleNumbers,
  onFilenameStemChange,
  onThemeChange,
  onIncludeObstacleNumbersChange,
  onExport,
  mp4Progress,
  mp4StartedAt,
  showHeader = true,
  render3dOptions,
  videoQuality,
  onVideoQualityChange,
  flythroughRoute = null,
  loop,
  t,
}: {
  format: ExportFormat;
  busy: string | null;
  readiness?: ExportReadiness;
  filenameStem: string;
  exportTheme: Theme;
  includeObstacleNumbers: boolean;
  onFilenameStemChange: (value: string) => void;
  onThemeChange: (theme: Theme) => void;
  onIncludeObstacleNumbersChange: (value: boolean) => void;
  onExport: () => void;
  mp4Progress: FlythroughProgress | null;
  mp4StartedAt: number | null;
  showHeader?: boolean;
  render3dOptions?: React.ReactNode;
  videoQuality: FlythroughQuality;
  onVideoQualityChange: (quality: FlythroughQuality) => void;
  flythroughRoute?: PolylineShape | null;
  loop: LoopOption;
  t: ReturnType<typeof useTranslations>;
}) {
  const isBusy = busy === format.busyId;
  const actionLabel = t("export.aria.exportFormat", { label: format.label });
  const hasOptions = !!format.showTheme || !!format.showRouteNumbers;
  const isBlocked = readiness?.status === "blocked";

  return (
    <div className="space-y-5">
      {showHeader ? (
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
              format.color
            )}
          >
            {format.icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-2">
              <span className="text-foreground block truncate text-sm font-medium">
                {format.label}
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide",
                  format.color
                )}
              >
                {format.ext}
              </span>
            </span>
            <span className="text-muted-foreground mt-1 block text-xs leading-relaxed">
              {format.description}
            </span>
          </span>
        </div>
      ) : format.id !== "render3d" ? (
        <p className="text-muted-foreground text-xs leading-relaxed">
          {format.description}
        </p>
      ) : null}

      <div className="space-y-4">
        <div>
          <label
            htmlFor={`export-filename-${format.id}`}
            className="text-muted-foreground text-[10px] font-semibold tracking-[0.12em] uppercase select-none"
          >
            {t("export.fields.filename.label")}
          </label>
          <div className="border-border/60 bg-background/70 focus-within:ring-ring/40 mt-1.5 flex min-w-0 overflow-hidden rounded-lg border focus-within:ring-1">
            <input
              id={`export-filename-${format.id}`}
              value={filenameStem}
              onChange={(event) => onFilenameStemChange(event.target.value)}
              className="text-foreground min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-hidden"
            />
            <span className="border-border/50 text-muted-foreground flex shrink-0 items-center border-l px-3 font-mono text-xs">
              .{format.fileExtension}
            </span>
          </div>
        </div>

        {format.id === "render3d" ? render3dOptions : null}
        {format.id === "mp4" ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="export-video-quality"
                className="text-sm font-medium"
              >
                {t("export.mp4.quality")}
              </label>
              <Select
                value={videoQuality}
                disabled={isBusy}
                onValueChange={(value) =>
                  onVideoQualityChange(value as FlythroughQuality)
                }
              >
                <SelectTrigger
                  id="export-video-quality"
                  className="w-auto gap-3"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(FLYTHROUGH_QUALITIES).map((quality) => (
                    <SelectItem key={quality} value={quality}>
                      {t(`export.mp4.qualities.${quality}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <FpvExportCameraSettings />
          </>
        ) : null}

        {hasOptions ? (
          <ExportOptionsStrip
            exportTheme={exportTheme}
            includeObstacleNumbers={includeObstacleNumbers}
            loop={format.id === "mp4" ? loop : undefined}
            showTheme={format.showTheme}
            showRouteNumbers={format.showRouteNumbers}
            onThemeChange={onThemeChange}
            onIncludeObstacleNumbersChange={onIncludeObstacleNumbersChange}
            t={t}
          />
        ) : null}

        {format.id === "mp4" && mp4Progress !== null && (
          <div className="space-y-1.5">
            <div className="text-muted-foreground flex justify-between text-[10px]">
              <span>
                {t("export.webm.progressLabel", {
                  duration: formatDuration(mp4Progress.videoDurationSeconds),
                })}
              </span>
              <span>
                {getFlythroughStatusText(mp4Progress, mp4StartedAt ?? null)}
              </span>
            </div>
            <div className="bg-border/30 h-1 w-full overflow-hidden rounded-full">
              <div
                className="h-full rounded-full bg-violet-500 transition-all duration-100"
                style={{ width: `${mp4Progress.progress * 100}%` }}
              />
            </div>
          </div>
        )}

        {readiness ? (
          <div
            className={cn(
              "flex items-start gap-2 rounded-md border px-2.5 py-2 text-xs leading-snug",
              readiness.status === "blocked"
                ? "border-destructive/25 bg-destructive/8 text-destructive"
                : "border-amber-500/25 bg-amber-500/8 text-amber-800 dark:text-amber-400"
            )}
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <p>{readiness.message}</p>
          </div>
        ) : null}

        {format.id === "mp4" && mp4Progress === null ? (
          <FpvExportDuration route={flythroughRoute} seamless={loop.checked} />
        ) : null}

        <button
          type="button"
          disabled={isBusy || isBlocked}
          aria-label={actionLabel}
          onClick={onExport}
          className={cn(
            "bg-foreground text-background hover:bg-foreground/90 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-9",
            (isBusy || isBlocked) && "cursor-not-allowed opacity-65"
          )}
        >
          {isBusy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Download className="size-4" />
          )}
          {isBusy && format.id === "render3d"
            ? t("export.presentation.exporting")
            : actionLabel}
        </button>
      </div>
    </div>
  );
}
function ExportOptionsStrip({
  loop,
  exportTheme,
  includeObstacleNumbers,
  showTheme = false,
  showRouteNumbers = false,
  onThemeChange,
  onIncludeObstacleNumbersChange,
  t,
  fullWidth = false,
}: {
  exportTheme: Theme;
  includeObstacleNumbers: boolean;
  showTheme?: boolean;
  loop?: LoopOption;
  fullWidth?: boolean;
  showRouteNumbers?: boolean;
  onThemeChange: (theme: Theme) => void;
  onIncludeObstacleNumbersChange: (value: boolean) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  if (!showTheme && !showRouteNumbers) return null;

  const labelClassName =
    "text-muted-foreground text-[10px] font-semibold tracking-[0.12em] uppercase select-none";

  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-3",
        fullWidth ? "w-full" : "pt-1"
      )}
    >
      {showTheme ? (
        <div className={fullWidth ? "w-full" : "w-32"}>
          <p className={labelClassName}>{t("export.theme.label")}</p>
          <div className="border-border/60 bg-muted/50 mt-1.5 grid grid-cols-2 gap-1 rounded-lg border p-1">
            <button
              type="button"
              onClick={() => onThemeChange("dark")}
              aria-pressed={exportTheme === "dark"}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                fullWidth ? "min-h-11 md:min-h-10" : "h-7",
                exportTheme === "dark"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Moon className="size-3.5" />
              {t("export.theme.dark")}
            </button>
            <button
              type="button"
              onClick={() => onThemeChange("light")}
              aria-pressed={exportTheme === "light"}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                fullWidth ? "min-h-11 md:min-h-10" : "h-7",
                exportTheme === "light"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sun
                className={cn(
                  "size-3.5",
                  exportTheme === "light"
                    ? "text-amber-700 dark:text-amber-400"
                    : ""
                )}
              />
              {t("export.theme.light")}
            </button>
          </div>
        </div>
      ) : null}

      {loop && (
        <div className="min-w-28">
          <p className={labelClassName}>{t("export.webm.loop")}</p>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <label
                  tabIndex={loop.allowed ? undefined : 0}
                  className={cn(
                    "border-border/60 bg-muted/50 mt-1.5 flex h-9 items-center justify-between gap-2 rounded-lg border px-2 text-xs",
                    loop.allowed
                      ? "cursor-pointer"
                      : "text-muted-foreground cursor-not-allowed"
                  )}
                >
                  {t("export.webm.seamless")}
                  <Switch
                    aria-label={t("export.webm.seamless")}
                    checked={loop.checked}
                    disabled={!loop.allowed}
                    onCheckedChange={loop.onChange}
                    className="data-[state=unchecked]:bg-muted-foreground/40 disabled:pointer-events-none"
                  />
                </label>
              </TooltipTrigger>
              <TooltipContent>
                {t(
                  loop.allowed
                    ? "export.webm.loopHint"
                    : "export.webm.loopDisabled"
                )}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}
      {showRouteNumbers ? (
        <div className="w-36">
          <p className={labelClassName}>{t("export.routeNumbers.label")}</p>
          <button
            type="button"
            onClick={() =>
              onIncludeObstacleNumbersChange(!includeObstacleNumbers)
            }
            className="bg-muted/40 text-foreground hover:bg-muted/60 mt-1.5 flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-xs transition-colors"
            aria-pressed={includeObstacleNumbers}
            aria-label={
              includeObstacleNumbers
                ? t("export.routeNumbers.disable")
                : t("export.routeNumbers.enable")
            }
          >
            <span className="truncate">{t("export.routeNumbers.hint")}</span>
            <span
              className={cn(
                "flex h-5 w-8 shrink-0 items-center rounded-full p-0.5 transition-colors",
                includeObstacleNumbers
                  ? "bg-foreground/90 justify-end"
                  : "bg-border/80 justify-start"
              )}
            >
              <span className="bg-background block size-4 rounded-full shadow-xs" />
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

type Export3dComposition = "overview" | "current";

function Export3dOptions({
  transparent,
  composition,
  activeTab,
  disabled,
  onTransparentChange,
  onCompositionChange,
  onAdjustView,
  children,
  t,
}: {
  transparent: boolean;
  composition: Export3dComposition;
  activeTab: "2d" | "3d";
  disabled: boolean;
  onTransparentChange: (value: boolean) => void;
  onCompositionChange: (value: Export3dComposition) => void;
  onAdjustView?: () => void;
  children: React.ReactNode;
  t: ReturnType<typeof useTranslations>;
}) {
  const hintId = useId();
  const backgroundId = useId();
  const usesTrackRenderer = composition === "overview" || transparent;
  const legendClassName =
    "text-muted-foreground text-[10px] font-semibold tracking-[0.12em] uppercase select-none";
  const options = [
    {
      value: "overview" as const,
      title: t("export.presentation.overview"),
      description: t("export.presentation.overviewChoice"),
      icon: Scan,
    },
    {
      value: "current" as const,
      title: t("export.presentation.currentCamera"),
      description: t("export.presentation.currentChoice"),
      icon: Camera,
    },
  ];

  return (
    <div className="space-y-4">
      <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
        <legend className={legendClassName}>
          {t("export.presentation.camera")}
        </legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {options.map((option) => (
            <label
              key={option.value}
              className={cn("min-w-0", !disabled && "cursor-pointer")}
            >
              <input
                type="radio"
                name="export-3d-camera"
                aria-label={option.title}
                aria-describedby={`${hintId}-${option.value}`}
                checked={composition === option.value}
                onChange={() => onCompositionChange(option.value)}
                className="peer sr-only"
              />
              <span className="border-border/60 peer-checked:border-foreground/35 peer-checked:bg-muted/60 peer-focus-visible:ring-ring/60 flex h-full min-h-18 flex-col gap-1 rounded-lg border px-3 py-2.5 peer-focus-visible:ring-2">
                <span className="flex items-center gap-2 text-xs font-semibold">
                  <option.icon className="size-3.5 shrink-0" />
                  {option.title}
                </span>
                <span
                  id={`${hintId}-${option.value}`}
                  className="text-muted-foreground text-xs leading-relaxed"
                >
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>
        {composition === "current" && onAdjustView && (
          <button
            type="button"
            disabled={disabled}
            onClick={onAdjustView}
            className="text-muted-foreground hover:text-foreground flex min-h-11 cursor-pointer items-center gap-2 text-xs underline underline-offset-4 md:min-h-9"
          >
            <Camera className="size-3.5" />
            {t("export.presentation.adjustView")}
          </button>
        )}
      </fieldset>
      <div
        className={cn(
          usesTrackRenderer && "grid grid-cols-2 items-start gap-3"
        )}
      >
        <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
          <legend className={legendClassName}>
            {t("export.presentation.background")}
          </legend>
          <div className="mt-1.5 flex min-h-13 items-center gap-2 md:min-h-12">
            <Switch
              id={backgroundId}
              checked={transparent}
              disabled={disabled}
              onCheckedChange={onTransparentChange}
              className={cn(
                "cursor-pointer",
                transparent ? "bg-foreground/90" : "bg-border/80"
              )}
              aria-describedby={hintId}
            />
            <label
              htmlFor={backgroundId}
              className={cn(
                "text-xs font-medium",
                !disabled && "cursor-pointer"
              )}
            >
              {t("export.presentation.transparent")}
            </label>
          </div>
        </fieldset>
        {usesTrackRenderer && (
          <fieldset
            disabled={disabled}
            aria-label={t("export.theme.label")}
            className="min-w-0 disabled:opacity-60"
          >
            {children}
          </fieldset>
        )}
      </div>
      <div className="border-border/50 space-y-1.5 border-t pt-3 text-xs leading-relaxed">
        <p id={hintId} className="text-muted-foreground">
          {t(
            transparent
              ? "export.presentation.transparentHint"
              : composition === "overview"
                ? "export.presentation.solidHint"
                : "export.presentation.sceneHint"
          )}
        </p>
        {composition === "current" && activeTab === "2d" && (
          <p className="text-muted-foreground">
            {t("export.presentation.prepareHint")}
          </p>
        )}
        <p className="font-medium tabular-nums">
          {t(
            usesTrackRenderer
              ? "export.presentation.resolution"
              : "export.presentation.sceneResolution"
          )}
        </p>
      </div>
    </div>
  );
}

export default function ExportDialog({
  open,
  onOpenChange,
  canvasRef,
  preview3DRef,
  activeTab,
  onRequest3DView,
  projectId = null,
}: ExportDialogProps) {
  const resolvedLocale = useLocale();
  const locale = isValidLocale(resolvedLocale) ? resolvedLocale : defaultLocale;
  const t = useTranslations("dialogs");
  const tExportPdf = useTranslations("exportPdf") as unknown as Translate;
  const tSetupEstimate = useTranslations(
    "setupEstimate"
  ) as unknown as Translate;
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const design = useEditor((s) => s.track.design);
  const { unitSystem } = useMeasurementUnitSystem();
  const currentTheme = useTheme();
  const mode = useEnvironmentMode();
  const hall = isIndoor(mode) ? mode : false;
  const showGrid = usePlanningGrid();
  const safetyNets = usePresentationStore((state) => state.safetyNets);
  const venueOptions = hall && hall !== "hall" ? { safetyNets } : {};
  const isTouch = useIsTouchDevice();
  const pngSceneryQuality = useSceneryQuality(
    isTouch,
    design.shapeOrder.length,
    design.field
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [videoQuality, setVideoQuality] = useState<FlythroughQuality>(
    DEFAULT_FLYTHROUGH_QUALITY
  );
  const [mp4Progress, setMp4Progress] = useState<FlythroughProgress | null>(
    null
  );
  const mp4ToastIdRef = useRef<string | number | null>(null);
  const [mp4StartedAt, setMp4StartedAt] = useState<number | null>(null);
  const [exportThemeSelection, setExportThemeSelection] = useState(() => ({
    sourceTheme: currentTheme,
    theme: currentTheme,
  }));
  const exportTheme =
    exportThemeSelection.sourceTheme === currentTheme
      ? exportThemeSelection.theme
      : currentTheme;
  const setExportTheme = useCallback(
    (theme: Theme) => {
      setExportThemeSelection({ sourceTheme: currentTheme, theme });
    },
    [currentTheme]
  );
  const [includeObstacleNumbers, setIncludeObstacleNumbers] = useState(true);
  const [canvasReady, setCanvasReady] = useState(false);
  const [transparent3d, setTransparent3d] = useState(true);
  const [composition3d, setComposition3d] =
    useState<Export3dComposition>("overview");

  useEffect(() => {
    if (!open) return;

    const sampleCanvasReady = () => {
      setCanvasReady(Boolean(canvasRef.current?.getStage()));
    };

    sampleCanvasReady();
    const intervalId = window.setInterval(sampleCanvasReady, 100);
    return () => window.clearInterval(intervalId);
  }, [canvasRef, open]);

  const baseName = sanitizeFilenameStem(design.title, "track");

  const getRacePackShareUrl = async () => {
    if (!projectId) return null;

    try {
      const response = await fetch(
        `/api/shares?projectId=${encodeURIComponent(projectId)}`
      );
      const payload = (await response.json()) as {
        ok: boolean;
        share?: {
          shareType: "temporary" | "published";
          token: string;
        } | null;
      };

      if (
        !response.ok ||
        !payload.ok ||
        payload.share?.shareType !== "published"
      ) {
        return null;
      }

      return new URL(
        buildStoredSharePath(payload.share.token, "2d"),
        window.location.origin
      ).toString();
    } catch {
      return null;
    }
  };

  const run = async <T,>(
    id: string,
    fn: () => T | Promise<T>,
    options?: {
      closeOnStart?: boolean;
      eventFormat?: ExportFormatId;
      successMessage?: string;
      toastId?: string | number;
    }
  ) => {
    setBusy(id);
    if (options?.closeOnStart) {
      onOpenChange(false);
    }
    try {
      const result = await fn();
      if (options?.eventFormat) {
        trackProductEvent("export.completed", {
          projectId: design.id,
          properties: {
            format: getProductEventExportFormat(options.eventFormat),
          },
        });
      }
      const warningText =
        !!result &&
        typeof result === "object" &&
        "warnings" in result &&
        Array.isArray((result as { warnings?: unknown }).warnings)
          ? (result as { warnings: string[] }).warnings.join(" ")
          : "";

      toast.success(
        warningText
          ? `${options?.successMessage ?? t("export.messages.exported")}. ${warningText}`
          : (options?.successMessage ?? t("export.messages.exported")),
        options?.toastId !== undefined ? { id: options.toastId } : undefined
      );
      if (!options?.closeOnStart) {
        onOpenChange(false);
      }
    } catch (err) {
      if (options?.eventFormat) {
        const format = getProductEventExportFormat(options.eventFormat);
        const failure = classifyProductExportFailure(format, err);
        trackProductEvent("export.failed", {
          projectId: design.id,
          properties: {
            format,
            ...failure,
            surface: "editor",
          },
        });
      }
      const message = err instanceof Error ? err.message : String(err);
      const description =
        options?.eventFormat === "mp4" &&
        err instanceof Error &&
        err.name === "NotSupportedError"
          ? t("export.mp4.unsupported")
          : t("export.errors.exportFailedDescription", { message });
      if (options?.toastId !== undefined) {
        toast.error(t("export.errors.exportFailed"), {
          description,
          id: options.toastId,
        });
      } else {
        toast.error(t("export.errors.exportFailed"), { description });
      }
    } finally {
      setBusy(null);
    }
  };

  const [activeCategory, setActiveCategory] =
    useState<ExportCategoryId>("visuals");
  const [selectedFormatByCategory, setSelectedFormatByCategory] = useState<
    Record<ExportCategoryId, ExportFormatId>
  >(DEFAULT_SELECTED_FORMAT_BY_CATEGORY);
  const [filenameByFormat, setFilenameByFormat] = useState<
    Partial<Record<ExportFormatId, string>>
  >({});

  const exportFormats: ExportFormat[] = [
    {
      id: "png",
      category: "visuals",
      ext: "PNG",
      fileExtension: "png",
      label: t("export.formats.image.label"),
      color: "bg-sky-500/15 text-sky-800 dark:text-sky-400",
      icon: <ImageIcon className="size-4" />,
      description: t("export.formats.image.descriptionFull"),
      busyId: "png",
      showTheme: true,
      showRouteNumbers: true,
    },
    {
      id: "svg",
      category: "visuals",
      ext: "SVG",
      fileExtension: "svg",
      label: t("export.formats.vector.label"),
      color: "bg-purple-500/15 text-purple-800 dark:text-purple-400",
      icon: <FileText className="size-4" />,
      description: t("export.formats.vector.descriptionFull"),
      busyId: "svg",
      showTheme: true,
      showRouteNumbers: true,
    },
    {
      id: "render3d",
      category: "visuals",
      ext: "PNG",
      fileExtension: "png",
      label: t("export.formats.render3d.label"),
      color: "bg-orange-500/15 text-orange-800 dark:text-orange-400",
      icon: <ImageIcon className="size-4" />,
      description: t("export.presentation.description"),
      busyId: "3d",
    },
    {
      id: "racePack",
      category: "raceDay",
      ext: "PDF",
      fileExtension: "pdf",
      label: t("export.formats.racePack.label"),
      color: "bg-red-500/15 text-red-800 dark:text-red-400",
      icon: <FileText className="size-4" />,
      description: t("export.formats.racePack.descriptionFull"),
      busyId: "race-day-pdf",
      showTheme: true,
      showRouteNumbers: true,
    },
    {
      id: "json",
      category: "projectData",
      ext: "JSON",
      fileExtension: "json",
      label: t("export.formats.projectFile.label"),
      color: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-400",
      icon: <Database className="size-4" />,
      description: t("export.formats.projectFile.descriptionFull"),
      busyId: "json",
    },
    {
      id: "viewerSnapshot",
      category: "projectData",
      ext: "ZIP",
      fileExtension: "tdviewer.zip",
      label: t("export.formats.viewerSnapshot.label"),
      color: "bg-sky-500/15 text-sky-800 dark:text-sky-400",
      icon: <Globe className="size-4" />,
      description: t("export.formats.viewerSnapshot.descriptionFull"),
      busyId: "viewerSnapshot",
    },
    {
      id: "mp4",
      category: "motion",
      ext: "MP4",
      fileExtension: "mp4",
      label: t("export.formats.cinematicFpv.label"),
      color: "bg-violet-500/15 text-violet-800 dark:text-violet-400",
      icon: <Video className="size-4" />,
      description: t("export.formats.cinematicFpv.descriptionFull"),
      busyId: "mp4",
      showTheme: true,
    },
    {
      id: "velocidrone",
      category: "simulatorLab",
      ext: "TRK",
      fileExtension: "trk",
      label: t("export.formats.velocidrone.label"),
      color: "bg-lime-500/15 text-lime-800 dark:text-lime-400",
      icon: <FlaskConical className="size-4" />,
      description: t("export.formats.velocidrone.descriptionFull"),
      busyId: "trk",
    },
  ];

  const [dateStamp] = useState(() => formatDateStamp(new Date()));

  const defaultFilenameStem = (formatId: ExportFormatId) => {
    switch (formatId) {
      case "png":
      case "svg":
        return [baseName, "2d", exportTheme, dateStamp].join("_");
      case "render3d":
        return [
          baseName,
          "3d",
          composition3d === "current" && !transparent3d
            ? currentTheme
            : exportTheme,
          dateStamp,
        ].join("_");
      case "racePack":
        return [baseName, "race_pack", exportTheme, dateStamp].join("_");
      case "json":
      case "velocidrone":
        return [baseName, dateStamp].join("_");
      case "viewerSnapshot":
        return [baseName, "viewer_snapshot", dateStamp].join("_");
      case "mp4":
        return [baseName, "flythrough", exportTheme, dateStamp].join("_");
    }
  };

  const filenameStemFor = (format: ExportFormat) =>
    sanitizeFilenameStem(
      filenameByFormat[format.id] ?? defaultFilenameStem(format.id),
      defaultFilenameStem(format.id),
      format.fileExtension
    );

  const filenameFor = (format: ExportFormat) =>
    `${filenameStemFor(format)}.${format.fileExtension}`;

  const flythroughRoute = useMemo(() => {
    for (const shapeId of design.shapeOrder) {
      const shape = design.shapeById[shapeId];
      if (shape?.kind === "polyline" && shape.points.length >= 2) return shape;
    }
    return null;
  }, [design.shapeById, design.shapeOrder]);
  const hasFlythroughRoute = flythroughRoute !== null;
  const [loopPreference, setLoopPreference] = usePersistentBoolean(
    "trackdraw.export.seamless"
  );
  const canLoop = !!flythroughRoute?.closed;
  const seamless = canLoop && loopPreference;
  const hasTrackContent = design.shapeOrder.some((shapeId) =>
    Boolean(design.shapeById[shapeId])
  );

  const handleExport = (formatId: ExportFormatId) => {
    const format = exportFormats.find((item) => item.id === formatId);
    if (!format) return;

    switch (formatId) {
      case "png":
        return run(
          "png",
          () =>
            exportPngFile(design, filenameFor(format), exportTheme, 3, {
              includeObstacleNumbers,
              locale,
              titleFallback: tExportPdf("untitledTrack"),
              unitSystem,
            }),
          { eventFormat: formatId }
        );
      case "svg":
        return run(
          "svg",
          () =>
            exportSvgFile(design, filenameFor(format), exportTheme, {
              includeObstacleNumbers,
              locale,
              titleFallback: tExportPdf("untitledTrack"),
              unitSystem,
            }),
          { eventFormat: formatId }
        );
      case "render3d":
        return run(
          "3d",
          async () => {
            const needsEditorCamera = composition3d === "current";
            if (needsEditorCamera && activeTab !== "3d") onRequest3DView?.();
            const waitForView = async <T,>(
              read: () => T | null | undefined
            ): Promise<T> => {
              const deadline = Date.now() + 15000;
              while (Date.now() < deadline) {
                const value = read();
                if (value) return value;
                await new Promise((resolve) => window.setTimeout(resolve, 100));
              }
              throw new Error(t("export.messages.view3dUnavailable"));
            };
            let dataUrl: string | undefined;
            if (composition3d === "overview" || transparent3d) {
              const camera =
                composition3d === "current"
                  ? await waitForView(() =>
                      preview3DRef?.current?.getCameraView()
                    )
                  : undefined;
              try {
                const { renderTrack3dPng } =
                  await import("@/lib/export/export3dPng");
                dataUrl = await renderTrack3dPng(
                  design,
                  exportTheme,
                  camera ?? undefined,
                  transparent3d,
                  {
                    quality: pngSceneryQuality,
                    showGrid,
                    hall,
                    ...venueOptions,
                  }
                );
              } catch {
                throw new Error(t("export.messages.presentationUnavailable"));
              }
            } else
              dataUrl = await waitForView(() =>
                preview3DRef?.current?.screenshot()
              );
            if (!dataUrl)
              throw new Error(t("export.messages.view3dUnavailable"));
            const a = document.createElement("a");
            a.href = dataUrl;
            a.download = filenameFor(format);
            a.click();
          },
          { eventFormat: formatId }
        );
      case "racePack":
        return run(
          "race-day-pdf",
          async () => {
            const stage = canvasRef.current?.getStage();
            if (!stage) throw new Error(t("export.messages.canvasNotReady"));
            const { exportPdf } = await import("@/lib/export/exportPdf");
            const shareUrl = await getRacePackShareUrl();
            await exportPdf(
              stage,
              design,
              filenameFor(format),
              exportTheme,
              { t: tExportPdf, tSetup: tSetupEstimate, tShapes },
              {
                includeObstacleNumbers,
                locale,
                preset: "race-day",
                shareUrl,
                unitSystem,
              }
            );
          },
          { eventFormat: formatId }
        );
      case "json":
        return run(
          "json",
          () => {
            const serialized = serializeDesign(design);
            downloadJsonFile(filenameFor(format), serialized);
          },
          { eventFormat: formatId }
        );
      case "viewerSnapshot":
        return run(
          "viewerSnapshot",
          async () => {
            const { exportViewerArchive } =
              await import("@/lib/export/viewer-archive");
            await exportViewerArchive(design, filenameFor(format));
          },
          { eventFormat: formatId }
        );
      case "mp4":
        return run(
          "mp4",
          async () => {
            const toastId = mp4ToastIdRef.current ?? "mp4-flythrough-export";
            const startedAt = Date.now();
            mp4ToastIdRef.current = toastId;
            setMp4Progress(null);
            setMp4StartedAt(startedAt);
            toast.loading(t("export.webm.renderingBackground"), {
              id: toastId,
            });
            const { exportFlythrough } =
              await import("@/lib/export/exportFlythrough");
            try {
              await exportFlythrough(
                design,
                filenameFor(format),
                exportTheme,
                (progress) => {
                  setMp4Progress(progress);
                  toast.loading(
                    t("export.webm.renderingProgress", {
                      status: getFlythroughStatusText(progress, startedAt),
                    }),
                    { id: toastId }
                  );
                },
                useFpvSettings.getState().settings,
                {
                  quality: mode === "design" ? null : "full",
                  showGrid,
                  hall,
                  ...venueOptions,
                },
                seamless,
                videoQuality
              );
            } finally {
              setMp4Progress(null);
              setMp4StartedAt(null);
              mp4ToastIdRef.current = null;
            }
          },
          {
            closeOnStart: true,
            eventFormat: formatId,
            successMessage: t("export.webm.ready"),
            toastId: "mp4-flythrough-export",
          }
        );
      case "velocidrone":
        return run(
          "trk",
          () => exportVelocidroneFile(design, filenameFor(format)),
          { eventFormat: formatId }
        );
    }
  };

  const categoryMeta: Record<
    ExportCategoryId,
    { title: string; icon: React.ReactNode }
  > = {
    visuals: {
      title: t("export.categories.visuals.title"),
      icon: <ImageIcon className="size-4" />,
    },
    raceDay: {
      title: t("export.categories.raceDay.title"),
      icon: <FileText className="size-4" />,
    },
    projectData: {
      title: t("export.categories.projectData.title"),
      icon: <Database className="size-4" />,
    },
    motion: {
      title: t("export.categories.motion.title"),
      icon: <Video className="size-4" />,
    },
    simulatorLab: {
      title: t("export.categories.simulatorLab.title"),
      icon: <FlaskConical className="size-4" />,
    },
  };

  const navItems: SidebarDialogNavItem[] = (
    ["visuals", "raceDay", "projectData", "motion", "simulatorLab"] as const
  ).map((id) => ({
    id,
    label: categoryMeta[id].title,
    icon: categoryMeta[id].icon,
  }));

  const activeFormats = exportFormats.filter(
    (format) => format.category === activeCategory
  );

  const selectedFormat =
    exportFormats.find(
      (format) => format.id === selectedFormatByCategory[activeCategory]
    ) ??
    activeFormats[0] ??
    exportFormats[0];

  function getExportReadiness(
    format: ExportFormat
  ): ExportReadiness | undefined {
    switch (format.id) {
      case "render3d":
        if (
          composition3d === "overview" ||
          activeTab === "3d" ||
          onRequest3DView
        )
          return undefined;
        return {
          status: "blocked",
          message: t("export.readiness.open3d"),
        };
      case "racePack":
        if (!hasTrackContent) {
          return {
            status: "blocked",
            message: t("export.readiness.emptyRacePack"),
          };
        }
        if (!canvasReady) {
          return {
            status: "blocked",
            message: t("export.readiness.canvasNotReady"),
          };
        }
        return undefined;
      case "mp4":
        if (hasFlythroughRoute) return undefined;
        return {
          status: "blocked",
          message: t("export.readiness.missingRaceLine"),
        };
      case "velocidrone":
        if (!hasTrackContent) {
          return {
            status: "blocked",
            message: t("export.readiness.emptyVelocidrone"),
          };
        }
        return {
          status: "warning",
          message: t("export.readiness.experimentalSimulator"),
        };
      default:
        return undefined;
    }
  }

  const selectedReadiness = getExportReadiness(selectedFormat);

  const hasMultipleFormats = activeFormats.length > 1;

  const activeContent = (
    <div className="space-y-5">
      {hasMultipleFormats ? (
        <div className="grid grid-cols-3 gap-1">
          {activeFormats.map((format) => (
            <ExportFormatChoice
              key={format.id}
              format={format}
              selected={selectedFormat.id === format.id}
              onSelect={() =>
                setSelectedFormatByCategory((current) => ({
                  ...current,
                  [activeCategory]: format.id,
                }))
              }
            />
          ))}
        </div>
      ) : null}

      <div
        className={cn(hasMultipleFormats && "border-border/40 border-t pt-5")}
      >
        <ExportSettingsPanel
          format={selectedFormat}
          showHeader={!hasMultipleFormats}
          busy={busy}
          readiness={selectedReadiness}
          filenameStem={
            filenameByFormat[selectedFormat.id] ??
            defaultFilenameStem(selectedFormat.id)
          }
          exportTheme={exportTheme}
          includeObstacleNumbers={includeObstacleNumbers}
          render3dOptions={
            <Export3dOptions
              transparent={transparent3d}
              composition={composition3d}
              activeTab={activeTab ?? "2d"}
              disabled={busy !== null}
              onTransparentChange={setTransparent3d}
              onCompositionChange={setComposition3d}
              onAdjustView={
                onRequest3DView
                  ? () => {
                      onRequest3DView({ closeExport: true });
                    }
                  : undefined
              }
              t={t}
            >
              <ExportOptionsStrip
                exportTheme={exportTheme}
                includeObstacleNumbers={false}
                showTheme
                fullWidth
                onThemeChange={setExportTheme}
                onIncludeObstacleNumbersChange={setIncludeObstacleNumbers}
                t={t}
              />
            </Export3dOptions>
          }
          onFilenameStemChange={(value) =>
            setFilenameByFormat((current) => ({
              ...current,
              [selectedFormat.id]: value,
            }))
          }
          onThemeChange={setExportTheme}
          onIncludeObstacleNumbersChange={setIncludeObstacleNumbers}
          onExport={() => handleExport(selectedFormat.id)}
          mp4Progress={selectedFormat.id === "mp4" ? mp4Progress : null}
          mp4StartedAt={selectedFormat.id === "mp4" ? mp4StartedAt : null}
          loop={{
            allowed: canLoop,
            checked: seamless,
            onChange: setLoopPreference,
          }}
          videoQuality={videoQuality}
          onVideoQualityChange={setVideoQuality}
          flythroughRoute={flythroughRoute}
          t={t}
        />
      </div>
    </div>
  );

  return (
    <SidebarDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("export.dialog.title")}
      subtitle={t("export.dialog.subtitle")}
      mobileSubtitle={t("export.dialog.subtitle")}
      navItems={navItems}
      activeItem={activeCategory}
      onItemChange={(id) => setActiveCategory(id as ExportCategoryId)}
      height={
        selectedFormat.id === "render3d"
          ? "h-[44rem] max-h-[calc(100dvh-4rem)]"
          : undefined
      }
    >
      {activeContent}
    </SidebarDialog>
  );
}
