import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { Play, Scan, Share2, ArrowRight, MessageCircle } from "lucide-react";
import { useTranslations } from "use-intl";
import type { SplitViewOption } from "../ViewModeSwitch";
import { OverlayControls } from "../../canvas/preview3d/overlay-controls";
import { OverlayToggle } from "../../canvas/preview3d/overlay-toggle";
import { Magnet, Ruler } from "lucide-react";
import type { EditorViewportTab } from "@/components/editor/mobile/Panels";

interface EditorMobileViewControlsProps {
  hasPath: boolean;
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
  saveStatusLabel: string;
  showShareActions?: boolean;
  studioHref?: string;
  splitView?: SplitViewOption;
  tab: EditorViewportTab;
  closePanel?: () => void;
  readOnly?: boolean;
}

export function ViewControls({
  closePanel,
  saveStatusLabel,
  hasPath,
  mobileObstacleNumbersEnabled,
  mobileRulersEnabled,
  onFitView,
  onSetMobileObstacleNumbersEnabled,
  onSetMobileRulersEnabled,
  onShare,
  onFeedback,
  onStartFlyThrough,
  onToggleSnapEnabled,
  readOnly = false,
  showShareActions = true,
  snapEnabled = false,
  studioHref = "/studio",
  splitView,
  tab,
}: EditorMobileViewControlsProps) {
  const t = useTranslations("editor.mobilePanels.viewControls");

  const tPreview = useTranslations("editor.preview3dOverlay");
  const tMode = useTranslations("editor.viewModeSwitch");
  const preview = tab === "3d" || !!splitView?.active;
  const action =
    "hover:bg-muted flex w-full min-h-12 items-center gap-3 px-2 text-xs font-medium disabled:opacity-45";
  return (
    <>
      <div>
        {readOnly && (
          <p className="text-muted-foreground px-2 text-xs">
            {saveStatusLabel}
          </p>
        )}
        <OverlayControls
          drawer
          preview={preview}
          showNumbers={mobileObstacleNumbersEnabled}
          onShowNumbers={onSetMobileObstacleNumbersEnabled}
        />
        {(!preview || splitView?.active) && (
          <>
            {onToggleSnapEnabled && !readOnly && (
              <OverlayToggle
                drawer
                icon={Magnet}
                label={t("controls.snap.label")}
                pressed={snapEnabled}
                onChange={onToggleSnapEnabled}
              />
            )}
            {!readOnly && (
              <OverlayToggle
                drawer
                icon={Ruler}
                label={t("controls.rulers.label")}
                pressed={mobileRulersEnabled}
                onChange={onSetMobileRulersEnabled}
              />
            )}
          </>
        )}
        <div className="border-border border-t">
          <button
            type="button"
            disabled={!hasPath}
            onClick={() => {
              closePanel?.();
              onStartFlyThrough();
            }}
            className={action}
          >
            <Play className="size-4" />
            {t("controls.flyThrough.label")}
          </button>
          <button
            type="button"
            onClick={() => {
              onFitView();
              closePanel?.();
            }}
            className={action}
          >
            <Scan className="size-4" />
            {splitView?.active
              ? tMode("fitBoth")
              : preview
                ? tPreview("fitCourse")
                : t("controls.fitToField.label")}
          </button>
        </div>
      </div>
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
