import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { Play, Scan, Share2, ArrowRight, MessageCircle } from "lucide-react";
import { useTranslations } from "use-intl";
import ViewModeSwitch, {
  type SplitViewOption,
} from "@/components/editor/ViewModeSwitch";
import { PreviewEnvironmentSwitch } from "@/components/canvas/preview3d/presentation-control";
import { GroundMarkerSettings } from "@/components/canvas/preview3d/ground-marker-controls";
import { cn } from "@/lib/utils";
import type { EditorViewportTab } from "@/components/editor/mobile/Panels";

interface EditorMobileViewControlsProps {
  hasPath: boolean;
  inspectorHint: string;
  mobileObstacleNumbersEnabled: boolean;
  mobileRulersEnabled: boolean;
  onFitView: () => void;
  onSetMobileObstacleNumbersEnabled: (enabled: boolean) => void;
  onSetMobileRulersEnabled: (enabled: boolean) => void;
  onShare?: () => void;
  onFeedback?: () => void;
  onStartFlyThrough: () => void;
  snapEnabled?: boolean;
  onToggleSnapEnabled?: () => void;
  onTabChange: (tab: EditorViewportTab) => void;
  saveStatusLabel: string;
  showShareActions?: boolean;
  studioHref?: string;
  splitView?: SplitViewOption;
  tab: EditorViewportTab;
  closePanel?: () => void;
  readOnly?: boolean;
}

function ToggleRow({
  description,
  enabled,
  onClick,
  title,
}: {
  description: string;
  enabled: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      aria-label={title}
      onClick={onClick}
      className={cn(
        "border-border/50 bg-muted/18 mt-2.5 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
        enabled
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-medium">{title}</p>
        <p className="text-muted-foreground/75 pt-0.5 text-[11px] leading-snug">
          {description}
        </p>
      </div>
      <div
        className={cn(
          "flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors",
          enabled
            ? "bg-foreground/90 justify-end"
            : "bg-border/80 justify-start"
        )}
      >
        <span className="bg-background block size-5 rounded-full shadow-xs" />
      </div>
    </button>
  );
}

export function ViewControls({
  closePanel,
  hasPath,
  inspectorHint,
  mobileObstacleNumbersEnabled,
  mobileRulersEnabled,
  onFitView,
  onSetMobileObstacleNumbersEnabled,
  onSetMobileRulersEnabled,
  onShare,
  onFeedback,
  onStartFlyThrough,
  onTabChange,
  onToggleSnapEnabled,
  readOnly = false,
  saveStatusLabel,
  showShareActions = true,
  snapEnabled = false,
  studioHref = "/studio",
  splitView,
  tab,
}: EditorMobileViewControlsProps) {
  const t = useTranslations("editor.mobilePanels.viewControls");
  const tPreview = useTranslations("editor.preview3dOverlay");
  const tMarkers = useTranslations("editor.preview3dOverlay.groundMarkers");
  const tMode = useTranslations("editor.viewModeSwitch");
  const tCommon = useTranslations("editor.common");
  const modeDescription = !readOnly
    ? `${inspectorHint}. ${saveStatusLabel}.`
    : tab === "3d"
      ? hasPath
        ? t("readOnly.review3dWithPath")
        : t("readOnly.review3dNoPath")
      : hasPath
        ? t("readOnly.review2dWithPath")
        : t("readOnly.review2dNoPath");

  return (
    <>
      <div>
        <p className="text-muted-foreground/60 mb-2.5 text-[11px] font-semibold tracking-widest uppercase">
          {readOnly ? saveStatusLabel : t("mode.current")}
        </p>
        <div className="border-border/50 bg-muted/18 rounded-2xl border px-3 py-3">
          <p className="text-foreground text-sm font-medium">
            {splitView?.active
              ? tMode(splitView.layout === "rows" ? "stacked" : "sideBySide")
              : tab === "2d"
                ? tCommon("canvas2d")
                : tCommon("preview3d")}
          </p>
          <p className="text-muted-foreground pt-1 text-[11px] leading-relaxed">
            {modeDescription}
          </p>
        </div>
      </div>
      <div>
        <p className="text-muted-foreground/60 mb-2.5 text-[11px] font-semibold tracking-widest uppercase">
          {t("mode.viewModeLabel")}
        </p>
        <ViewModeSwitch
          value={tab}
          splitView={
            splitView && {
              ...splitView,
              onSelect: () => {
                splitView.onSelect();
                closePanel?.();
              },
            }
          }
          onValueChange={(nextTab) => {
            onTabChange(nextTab);
            closePanel?.();
          }}
          size="drawer"
        />
        <button
          type="button"
          onClick={() => {
            onFitView();
            if (tab === "3d" || splitView?.active) closePanel?.();
          }}
          className="border-border/50 bg-muted/18 text-muted-foreground hover:bg-muted/28 hover:text-foreground mt-2.5 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-medium">
              {splitView?.active
                ? tMode("fitBoth")
                : tab === "3d"
                  ? tPreview("fitCourse")
                  : t("controls.fitToField.label")}
            </p>
            {!splitView?.active && tab === "2d" && (
              <p className="text-muted-foreground/75 pt-0.5 text-[11px] leading-snug">
                {t("controls.fitToField.description")}
              </p>
            )}
          </div>
          <Scan className="size-4 shrink-0" />
        </button>
        <ToggleRow
          title={t("controls.obstacleNumbers.label")}
          description={t("controls.obstacleNumbers.description")}
          enabled={mobileObstacleNumbersEnabled}
          onClick={() =>
            onSetMobileObstacleNumbersEnabled(!mobileObstacleNumbersEnabled)
          }
        />
        {tab === "2d" ? (
          <>
            {onToggleSnapEnabled && (
              <button
                type="button"
                aria-label={t("controls.snap.label")}
                onClick={onToggleSnapEnabled}
                className={cn(
                  "border-border/50 bg-muted/18 mt-2.5 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
                  snapEnabled
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium">
                    {t("controls.snap.label")}
                  </p>
                  <p className="text-muted-foreground/75 pt-0.5 text-[11px] leading-snug">
                    {t("controls.snap.description")}
                  </p>
                </div>
                <div
                  className={cn(
                    "flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors",
                    snapEnabled
                      ? "bg-foreground/90 justify-end"
                      : "bg-border/80 justify-start"
                  )}
                >
                  <span className="bg-background block size-5 rounded-full shadow-xs" />
                </div>
              </button>
            )}
            <ToggleRow
              title={t("controls.rulers.label")}
              description={t("controls.rulers.description")}
              enabled={mobileRulersEnabled}
              onClick={() => onSetMobileRulersEnabled(!mobileRulersEnabled)}
            />
          </>
        ) : null}
        {tab === "3d" || splitView?.active ? (
          <>
            <button
              type="button"
              onClick={() => {
                closePanel?.();
                onStartFlyThrough();
              }}
              disabled={!hasPath}
              className={cn(
                "border-border/50 bg-muted/18 mt-2.5 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
                hasPath
                  ? "text-muted-foreground hover:bg-muted/28 hover:text-foreground"
                  : "text-muted-foreground/45 cursor-not-allowed"
              )}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium">
                  {t("controls.flyThrough.label")}
                </p>
                <p className="text-muted-foreground/75 pt-0.5 text-[11px] leading-snug">
                  {hasPath
                    ? t("controls.flyThrough.descriptions.available")
                    : readOnly
                      ? t("controls.flyThrough.descriptions.readOnly")
                      : t("controls.flyThrough.descriptions.draw")}
                </p>
              </div>
              <Play className="size-4 shrink-0" />
            </button>
          </>
        ) : null}
      </div>
      {tab === "3d" || splitView?.active ? (
        <div>
          <p className="text-muted-foreground/60 mb-2.5 text-[11px] font-semibold tracking-widest uppercase">
            {tPreview("environment")}
          </p>
          <PreviewEnvironmentSwitch variant="drawer" />
          <p className="text-muted-foreground/60 mt-4 mb-2.5 text-[11px] font-semibold tracking-widest uppercase">
            {tMarkers("label")}
          </p>
          <GroundMarkerSettings variant="drawer" />
        </div>
      ) : null}
      {readOnly && showShareActions ? (
        <div>
          <p className="text-muted-foreground/60 mb-2.5 text-[11px] font-semibold tracking-widest uppercase">
            {t("share.sectionLabel")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Link<RegisteredRouter, string, string>
              href={studioHref}
              preload={false}
              className="border-border/50 bg-muted/18 text-muted-foreground hover:bg-muted/28 hover:text-foreground flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 transition-all"
            >
              <ArrowRight className="size-4" />
              <span className="max-w-full truncate text-[11px] leading-none font-medium">
                {t("share.editableCopy")}
              </span>
            </Link>
            <button
              type="button"
              onClick={onShare}
              className="border-border/50 bg-muted/18 text-muted-foreground hover:bg-muted/28 hover:text-foreground flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 transition-all"
            >
              <Share2 className="size-4" />
              <span className="max-w-full truncate text-[11px] leading-none font-medium">
                {t("share.shareButton")}
              </span>
            </button>
          </div>
        </div>
      ) : null}
      {readOnly && onFeedback ? (
        <div>
          <p className="text-muted-foreground/60 mb-2.5 text-[11px] font-semibold tracking-widest uppercase">
            {t("support.sectionLabel")}
          </p>
          <button
            type="button"
            onClick={() => {
              closePanel?.();
              onFeedback();
            }}
            className="border-border/50 bg-muted/18 text-muted-foreground hover:bg-muted/28 hover:text-foreground flex min-h-12 w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-colors"
          >
            <MessageCircle className="size-4 shrink-0" />
            <span>
              <span className="block text-[11px] font-medium">
                {t("support.label")}
              </span>
              <span className="text-muted-foreground/75 mt-0.5 block text-[11px] leading-snug">
                {t("support.description")}
              </span>
            </span>
          </button>
        </div>
      ) : null}
    </>
  );
}
