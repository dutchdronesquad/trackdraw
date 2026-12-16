import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { CircleHelp, Hash, PanelLeft, Share2, Tag } from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/AppTooltip";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import ViewModeSwitch from "@/components/editor/ViewModeSwitch";

interface HeaderProps {
  tab: "2d" | "3d";
  onTabChange: (tab: "2d" | "3d") => void;
  embedMode?: boolean;
  title?: string;
  contextLabel?: string;
  studioHref?: string;
  showObstacleNumbers?: boolean;
  onToggleObstacleNumbers?: () => void;
  onShare?: () => void;
  onFeedback: () => void;
  trackInfoOpen?: boolean;
  onToggleTrackInfo?: () => void;
}

export default function Header({
  tab,
  onTabChange,
  embedMode = false,
  title,
  contextLabel,
  studioHref = "/studio",
  showObstacleNumbers = false,
  onToggleObstacleNumbers,
  onShare,
  onFeedback,
  trackInfoOpen,
  onToggleTrackInfo,
}: HeaderProps) {
  const t = useTranslations("editor");
  const resolvedTitle = title ?? t("shell.untitledTrack");
  const theme = useTheme();

  return (
    <header className="border-border bg-sidebar relative z-20 flex h-12 shrink-0 items-center gap-2 border-b px-3 select-none lg:h-11">
      <div className="flex min-w-0 flex-1 shrink-0 items-center gap-2">
        <div
          className={cn(
            "flex shrink-0 items-center",
            // Line the panel toggle up with the right edge of the track info panel.
            onToggleTrackInfo && "lg:w-[calc(20rem-1.25rem)]"
          )}
        >
          <Link
            to="/"
            preload={false}
            aria-label={t("toolbar.homepageLabel")}
            className="hidden shrink-0 items-center rounded-xs opacity-90 transition-opacity hover:opacity-100 lg:flex"
          >
            <span className="relative block h-7 w-37">
              <img
                src={`/assets/brand/trackdraw-logo-mono-${theme === "dark" ? "darkbg" : "lightbg"}.svg`}
                alt="TrackDraw"

                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                }}
                draggable={false}
              />
            </span>
          </Link>

          {onToggleTrackInfo ? (
            <Tooltip>
              <TooltipTrigger
                onClick={onToggleTrackInfo}
                aria-pressed={trackInfoOpen}
                aria-label={
                  trackInfoOpen
                    ? t("header.hideTrackInfo")
                    : t("header.showTrackInfo")
                }
                className={cn(
                  "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring ml-auto hidden size-7 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none md:flex",
                  trackInfoOpen && "text-foreground"
                )}
              >
                <PanelLeft className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>
                {trackInfoOpen
                  ? t("header.hideTrackInfo")
                  : t("header.showTrackInfo")}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>

        <ViewModeSwitch
          value={tab}
          onValueChange={onTabChange}
          size="mobile"
          className="lg:hidden"
        />
      </div>

      <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center lg:hidden">
        <Link
          to="/"
          preload={false}
          aria-label={t("toolbar.homepageLabel")}
          className="flex items-center rounded-xs opacity-90 transition-opacity hover:opacity-100"
        >
          <span className="relative block h-9 w-36 sm:w-40">
            <img
              src={`/assets/brand/trackdraw-logo-mono-${theme === "dark" ? "darkbg" : "lightbg"}.svg`}
              alt="TrackDraw"

              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }}
              draggable={false}
            />
          </span>
        </Link>
      </div>

      <div
        className={cn(
          "pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden -translate-x-1/2 items-center justify-center",
          !trackInfoOpen && "lg:flex"
        )}
      >
        <div className="flex max-w-[42vw] items-center justify-center gap-2 px-6">
          <span className="text-foreground/70 truncate text-center text-sm">
            {resolvedTitle}
          </span>
          <span className="text-muted-foreground/55 hidden shrink-0 text-[11px] font-medium xl:inline">
            /
          </span>
          <span className="text-muted-foreground/70 hidden shrink-0 text-[11px] font-medium xl:inline">
            {contextLabel ??
              (embedMode
                ? t("sharedHeader.embedLabel")
                : t("sharedHeader.sharedPreviewLabel"))}
          </span>
        </div>
      </div>

      <div className="ml-auto flex h-full shrink-0 items-center gap-1">
        <div className="mr-1 hidden lg:flex">
          <ViewModeSwitch
            value={tab}
            onValueChange={onTabChange}
            size="desktop"
          />
        </div>

        <div className="bg-border/80 mx-1 hidden h-4 w-px lg:block" />

        {onToggleObstacleNumbers ? (
          <Tooltip>
            <TooltipTrigger
              onClick={onToggleObstacleNumbers}
              className={cn(
                "text-muted-foreground hidden size-7 items-center justify-center rounded-md transition-colors lg:flex",
                showObstacleNumbers
                  ? "text-foreground hover:bg-muted"
                  : "hover:text-foreground hover:bg-muted"
              )}
              aria-label={
                showObstacleNumbers
                  ? t("header.hideObstacleNumbers")
                  : t("header.showObstacleNumbers")
              }
            >
              {showObstacleNumbers ? (
                <Hash className="size-3.5" />
              ) : (
                <Tag className="size-3.5" />
              )}
            </TooltipTrigger>
            <TooltipContent>
              {showObstacleNumbers
                ? t("header.hideObstacleNumbers")
                : t("header.showObstacleNumbers")}
            </TooltipContent>
          </Tooltip>
        ) : null}

        {!embedMode ? (
          <>
            <div className="bg-border/80 mx-1 hidden h-4 w-px sm:block" />
            {onShare ? (
              <button
                type="button"
                onClick={onShare}
                className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring hidden h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none lg:inline-flex"
              >
                <Share2 className="size-3.5" />
                <span>{t("header.share")}</span>
              </button>
            ) : null}
            <Link<RegisteredRouter, string, string>
              href={studioHref}
              preload={false}
              className={cn(
                "border-brand-primary/30 bg-brand-primary/8 text-brand-primary hover:bg-brand-primary/12 hidden h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors sm:h-7 sm:px-2.5",
                trackInfoOpen ? "sm:hidden" : "sm:inline-flex"
              )}
            >
              {t("header.makeEditableCopy")}
            </Link>
          </>
        ) : null}

        <Tooltip>
          <TooltipTrigger
            onClick={onFeedback}
            className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring hidden size-7 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none lg:flex"
            aria-label={t("header.feedbackSupport")}
          >
            <CircleHelp className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent>{t("header.feedbackSupport")}</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
