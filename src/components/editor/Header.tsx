import { createClientOnlyFn } from "@tanstack/react-start";
import type { RegisteredRouter } from "@tanstack/react-router";

import { browserLazy } from "@/lib/browser-lazy";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useStudioDialog, useStudioDialogs } from "./StudioDialogsProvider";
import { useTranslations } from "use-intl";
import { useUndoRedo } from "@/hooks/editor/useUndoRedo";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import { buttonVariants } from "@/components/ui/button";
import {
  Undo2,
  Redo2,
  Share2,
  Eye,
  Cloud,
  CloudOff,
  CloudUpload,
  Download,
  Keyboard,
  LoaderCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Save,
  Hash,
  Tag,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import ViewModeSwitch, {
  type SplitViewOption,
} from "@/components/editor/ViewModeSwitch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const MobileAppMenu = browserLazy(
  createClientOnlyFn(() => import("@/components/editor/MobileAppMenu")),
  {}
);

const AccountDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/AccountDialog")),
  {}
);

const ThemeToggle = browserLazy<
  Parameters<typeof import("@/components/ThemeToggle").ThemeToggle>[0]
>(
  createClientOnlyFn(() =>
    import("@/components/ThemeToggle").then((mod) => ({
      default: mod.ThemeToggle,
    }))
  ),
  {}
);

const LanguagePicker = browserLazy<
  Parameters<typeof import("@/components/LanguagePicker").LanguagePicker>[0]
>(
  createClientOnlyFn(() =>
    import("@/components/LanguagePicker").then((mod) => ({
      default: mod.LanguagePicker,
    }))
  ),
  {}
);

const INSPECTOR_WIDTH = "21.25rem";

interface HeaderProps {
  tab: "2d" | "3d";
  onTabChange: (t: "2d" | "3d") => void;
  splitView?: SplitViewOption & {
    ratio: number;
    onRatioChange: (ratio: number) => void;
  };
  onShare?: () => void;
  onExport?: () => void;
  onImport?: () => void;
  onOpenProjectManager?: () => void;
  onSaveSnapshot?: () => void;
  saveLabel?: string;
  onOpenShortcuts?: () => void;
  onFeedback?: () => void;
  readOnly?: boolean;
  hideTabsOnMobile?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  title?: string;
  studioHref?: string;
  lastSnapshotLabel?: string | null;
  statusLabel?: string;
  statusTone?: "default" | "pending" | "syncing" | "success" | "error";
  onRetrySync?: () => void;
  selectionLabel?: string;
  showObstacleNumbers?: boolean;
  onToggleObstacleNumbers?: () => void;
}

export default function Header({
  tab,
  onTabChange,
  splitView,
  onShare,
  onExport,
  onImport,
  onOpenProjectManager,
  onSaveSnapshot,
  saveLabel,
  onOpenShortcuts,
  onFeedback,
  readOnly = false,
  collapsed,
  onToggleCollapsed,
  title,
  studioHref = "/studio",
  lastSnapshotLabel,
  statusLabel,
  statusTone = "default",
  onRetrySync,
  showObstacleNumbers = false,
  onToggleObstacleNumbers,
}: HeaderProps) {
  const t = useTranslations("editor.header");
  const tToolbar = useTranslations("editor.toolbar");
  const tView = useTranslations("editor.viewModeSwitch");
  const resolvedTitle = title ?? t("untitledTitle");
  const { undo, redo, canUndo, canRedo } = useUndoRedo();
  const theme = useTheme();
  const [showMobileAppMenu, setShowMobileAppMenu] = useState(false);
  const [accountOpen, handleAccountOpenChange] = useStudioDialog("account");
  const dialogNavigation = useStudioDialogs();

  const statusIcon =
    statusTone === "error" ? (
      <CloudOff className="size-3.5" />
    ) : statusTone === "pending" ? (
      <CloudUpload className="size-3.5" />
    ) : statusTone === "syncing" ? (
      <LoaderCircle className="size-3.5 animate-spin" />
    ) : (
      <Cloud className="size-3.5" />
    );
  const statusWord =
    statusTone === "error"
      ? t("statusFailed")
      : statusTone === "pending"
        ? t("statusPending")
        : statusTone === "syncing"
          ? t("statusSyncing")
          : t("statusSynced");
  const canRetryStatus = statusTone === "error" && Boolean(onRetrySync);

  const openFeedback = () => {
    onFeedback?.();
  };
  const headerActionClass =
    "text-muted-foreground hover:bg-muted hover:text-foreground hidden h-8 cursor-pointer gap-1.5 px-2 text-xs lg:inline-flex lg:h-7 lg:px-2.5";

  const viewToggle = (
    <ViewModeSwitch
      value={tab}
      onValueChange={onTabChange}
      size="desktop"
      splitView={splitView}
    />
  );

  const mobileTabToggle = (
    <ViewModeSwitch value={tab} onValueChange={onTabChange} size="mobile" />
  );

  return (
    <>
      <header className="border-border bg-sidebar relative z-20 flex h-12 shrink-0 items-center gap-2 border-b px-3 select-none lg:h-11">
        <div className="flex min-w-0 flex-1 shrink-0 items-center gap-2">
          {readOnly && (
            <Link
              to="/"
              preload={false}
              aria-label={tToolbar("homepageLabel")}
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
          )}
          {!readOnly && onToggleCollapsed && (
            <Tooltip>
              <TooltipTrigger
                onClick={() => onToggleCollapsed()}
                className="text-muted-foreground hover:text-foreground hover:bg-muted hidden size-7 shrink-0 items-center justify-center rounded-md transition-colors lg:flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-3.5" />
                ) : (
                  <PanelLeftClose className="size-3.5" />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {collapsed ? t("expandSidebar") : t("collapseSidebar")}
              </TooltipContent>
            </Tooltip>
          )}
          <div className="flex items-center gap-2 lg:hidden">
            {mobileTabToggle}
          </div>
        </div>

        <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center lg:hidden">
          <Link
            to="/"
            preload={false}
            aria-label={tToolbar("homepageLabel")}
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

        {!readOnly && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden items-center justify-center xl:flex"
            style={{ right: INSPECTOR_WIDTH }}
          >
            <div className="flex max-w-md items-center gap-2 px-6">
              <span className="text-foreground/70 truncate text-center text-sm">
                {resolvedTitle}
              </span>
            </div>
          </div>
        )}

        <div className="ml-auto flex h-full shrink-0 items-center gap-1">
          <div className="mr-1 hidden items-center gap-0.5 lg:flex">
            {viewToggle}
            {splitView?.active && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={tView("viewOptions")}
                  title={tView("viewOptions")}
                  className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring flex h-7 w-6 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2"
                >
                  <ChevronDown className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuRadioGroup
                    value={String(splitView.ratio)}
                    onValueChange={(value) =>
                      splitView.onRatioChange(Number(value))
                    }
                  >
                    <DropdownMenuRadioItem value="60">
                      {tView("splitMore2d")}
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="50">
                      {tView("splitBalanced")}
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="40">
                      {tView("splitMore3d")}
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="bg-border/80 mx-1 hidden h-4 w-px lg:block" />

          {onToggleObstacleNumbers && (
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
                    ? t("hideObstacleNumbers")
                    : t("showObstacleNumbers")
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
                  ? t("hideObstacleNumbers")
                  : t("showObstacleNumbers")}
              </TooltipContent>
            </Tooltip>
          )}

          {readOnly && (
            <>
              <span className="hidden shrink-0 items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-400 sm:flex">
                <Eye className="size-3" />
                {t("sharedReviewBadge")}
              </span>
              <div className="bg-border/80 mx-1 hidden h-4 w-px sm:block" />
              <Link<RegisteredRouter, string, string>
                href={studioHref}
                preload={false}
                className="text-muted-foreground hover:bg-muted hover:text-foreground hidden h-8 items-center gap-1.5 rounded-md px-2 text-xs transition-colors sm:inline-flex sm:h-7 sm:px-2.5"
              >
                {t("makeEditableCopy")}
              </Link>
              <div className="bg-border/80 mx-1 hidden h-4 w-px sm:block" />
            </>
          )}

          {/* Undo/Redo — hidden on mobile */}
          {!readOnly && (
            <div className="hidden items-center gap-1 sm:flex">
              <Tooltip>
                <TooltipTrigger
                  className={cn(
                    "text-muted-foreground flex size-7 items-center justify-center rounded-md transition-colors",
                    canUndo
                      ? "hover:text-foreground hover:bg-muted"
                      : "pointer-events-none opacity-25"
                  )}
                  onClick={() => undo()}
                  aria-label={t("undo")}
                >
                  <Undo2 className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>
                  {t("undo")}{" "}
                  <span className="ml-1 font-mono text-[11px] opacity-65">
                    ⌃Z
                  </span>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  className={cn(
                    "text-muted-foreground flex size-7 items-center justify-center rounded-md transition-colors",
                    canRedo
                      ? "hover:text-foreground hover:bg-muted"
                      : "pointer-events-none opacity-25"
                  )}
                  onClick={() => redo()}
                  aria-label={t("redo")}
                >
                  <Redo2 className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>
                  {t("redo")}{" "}
                  <span className="ml-1 font-mono text-[11px] opacity-65">
                    ⌃Y
                  </span>
                </TooltipContent>
              </Tooltip>
              {onSaveSnapshot && (
                <Tooltip>
                  <TooltipTrigger
                    className="text-muted-foreground hover:text-foreground hover:bg-muted hidden size-7 cursor-pointer items-center justify-center rounded-md transition-colors lg:flex"
                    onClick={onSaveSnapshot}
                    aria-label={saveLabel ?? t("saveSnapshot")}
                  >
                    <Save className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent className="flex flex-col gap-0.5">
                    <span>
                      {saveLabel ?? t("saveSnapshot")}{" "}
                      <span className="font-mono text-[11px] opacity-65">
                        ⌘S
                      </span>
                    </span>
                    {lastSnapshotLabel && (
                      <span className="opacity-60">{lastSnapshotLabel}</span>
                    )}
                  </TooltipContent>
                </Tooltip>
              )}
              {onOpenShortcuts && (
                <Tooltip>
                  <TooltipTrigger
                    onClick={onOpenShortcuts}
                    className="text-muted-foreground hover:text-foreground hover:bg-muted hidden size-7 items-center justify-center rounded-md transition-colors sm:flex"
                    aria-label={t("keyboardShortcuts")}
                  >
                    <Keyboard className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>{t("keyboardShortcuts")}</TooltipContent>
                </Tooltip>
              )}
              {statusLabel ? (
                <>
                  <div className="bg-border/80 mx-1 hidden h-4 w-px lg:block" />
                  <Tooltip>
                    <TooltipTrigger
                      onClick={canRetryStatus ? onRetrySync : undefined}
                      className={cn(
                        "hidden items-center gap-1 rounded-md px-1 py-0.5 text-[10px] transition-colors lg:inline-flex",
                        canRetryStatus &&
                          "hover:bg-destructive/10 cursor-pointer",
                        statusTone === "error"
                          ? "text-destructive/85"
                          : statusTone === "pending"
                            ? "text-foreground/80"
                            : statusTone === "success"
                              ? "text-primary/80"
                              : statusTone === "syncing"
                                ? "text-foreground/65"
                                : "text-muted-foreground/80"
                      )}
                      aria-label={
                        canRetryStatus
                          ? t("retrySync", { status: statusLabel ?? "" })
                          : statusLabel
                      }
                    >
                      {statusIcon}
                      <span>{statusWord}</span>
                    </TooltipTrigger>
                    <TooltipContent>{statusLabel}</TooltipContent>
                  </Tooltip>
                </>
              ) : null}
            </div>
          )}

          {!readOnly && (
            <>
              <div className="bg-border/80 mx-1 hidden h-4 w-px sm:block" />
            </>
          )}

          {!readOnly && onExport && (
            <button
              onClick={onExport}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                headerActionClass
              )}
            >
              <Download className="size-3.5" />
              <span>{t("export")}</span>
            </button>
          )}

          {onShare && (
            <button
              onClick={onShare}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                headerActionClass
              )}
            >
              <Share2 className="size-3.5" />
              <span>{t("share")}</span>
            </button>
          )}

          {!readOnly &&
          onImport &&
          onExport &&
          onOpenProjectManager &&
          onShare ? (
            showMobileAppMenu ? (
              <MobileAppMenu
                defaultOpen
                hideTrigger
                onMenuOpenChange={(open) => {
                  if (!open) {
                    setShowMobileAppMenu(false);
                  }
                }}
                onOpenAccount={() => {
                  handleAccountOpenChange(true);
                }}
                onOpenProjects={onOpenProjectManager}
                onImport={onImport}
                onExport={onExport}
                onShare={onShare}
                onFeedback={openFeedback}
              />
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  event.currentTarget.blur();
                  setShowMobileAppMenu(true);
                }}
                className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-8 items-center justify-center rounded-md transition-colors lg:hidden"
                aria-label={t("openAppMenu")}
              >
                <Menu className="size-4" />
              </button>
            )
          ) : null}

          <div className="bg-border/80 mx-1 hidden h-5 w-px lg:block lg:h-4" />
          <div className="hidden lg:block">
            <LanguagePicker />
          </div>
          <div className="bg-border/80 mx-1 hidden h-5 w-px lg:block lg:h-4" />
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <AccountDialog
        open={accountOpen}
        onOpenChange={handleAccountOpenChange}
        view={dialogNavigation?.accountView}
        onViewChange={dialogNavigation?.setAccountView}
        mobile
      />
    </>
  );
}
