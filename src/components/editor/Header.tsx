import type { EditorView } from "@/lib/editor/view";
import { TrackDrawIcon } from "./TrackDrawIcon";
import { createClientOnlyFn } from "@tanstack/react-start";
import type { RegisteredRouter } from "@tanstack/react-router";

import { browserLazy } from "@/lib/browser-lazy";
import { Link } from "@tanstack/react-router";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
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
  Box,
  Map as MapIcon,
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
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import {
  DesktopProjectTitle,
  MobileProjectTitle,
  type ProjectTitleStatus,
} from "@/components/editor/ProjectTitle";
import { LanguagePicker } from "@/components/LanguagePicker";
import { MeasurementUnitToggle } from "@/components/MeasurementUnitToggle";
import { MenuIcon } from "@/components/MenuIcon";
import { ThemeToggle } from "@/components/ThemeToggle";

const MobileAppMenu = browserLazy(
  createClientOnlyFn(() => import("@/components/editor/MobileAppMenu")),
  {}
);

const AccountDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/AccountDialog")),
  {}
);

interface HeaderProps {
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
  editableTitle?: string;
  onRenameTitle?: (title: string) => void;
  studioHref?: string;
  lastSnapshotLabel?: string | null;
  statusLabel?: string;
  statusTone?: "default" | "pending" | "syncing" | "success" | "error";
  onRetrySync?: () => void;
  selectionLabel?: string;
  /** Switch between 2D and 3D, shown instead of the logo on mobile. */
  view?: { value: EditorView; onChange: (view: EditorView) => void };
  /** Keeps the menus available while the bar itself has no room. */
  barHidden?: boolean;
  appMenuOpen?: boolean;
  onAppMenuOpenChange?: (open: boolean) => void;
}

export default function Header({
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
  editableTitle,
  onRenameTitle,
  studioHref = "/studio",
  lastSnapshotLabel,
  statusLabel,
  statusTone = "default",
  onRetrySync,
  view,
  barHidden = false,
  appMenuOpen,
  onAppMenuOpenChange,
}: HeaderProps) {
  const t = useTranslations("editor.header");
  const common = useTranslations("common");
  const units = useTranslations("inspector.layout.field");
  const menu = useTranslations("editor.mobileAppMenu");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const sidebarButtonClass =
    "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring hidden size-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-hidden lg:flex";
  const tToolbar = useTranslations("editor.toolbar");
  const resolvedTitle = title ?? t("untitledTitle");
  const { undo, redo, canUndo, canRedo } = useUndoRedo(false);
  const theme = useTheme();
  const [localAppMenu, setLocalAppMenu] = useState(false);
  const showMobileAppMenu = appMenuOpen ?? localAppMenu;
  const setShowMobileAppMenu = onAppMenuOpenChange ?? setLocalAppMenu;
  // Loaded on first use and kept, so it can also animate out.
  const [appMenuUsed, setAppMenuUsed] = useState(false);
  if (showMobileAppMenu && !appMenuUsed) setAppMenuUsed(true);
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
  const projectStatus: ProjectTitleStatus | undefined = statusLabel
    ? {
        icon: statusIcon,
        word: statusWord,
        label: statusLabel,
        toneClassName:
          statusTone === "error"
            ? "text-destructive"
            : statusTone === "pending"
              ? "text-foreground/80"
              : statusTone === "success"
                ? "text-primary/80"
                : statusTone === "syncing"
                  ? "text-foreground/65"
                  : "text-muted-foreground",
        onRetry: canRetryStatus ? onRetrySync : undefined,
        retryLabel: canRetryStatus
          ? t("retrySync", { status: statusLabel })
          : undefined,
      }
    : undefined;
  const projectTitleProps = {
    title: resolvedTitle,
    editableTitle: editableTitle ?? title ?? "",
    onRename: onRenameTitle,
    status: projectStatus,
    onSaveSnapshot,
    lastSnapshotLabel,
    saveLabel,
    onOpenProjectManager,
  };

  const openFeedback = () => {
    onFeedback?.();
  };
  const headerActionClass =
    "text-muted-foreground hover:bg-muted hover:text-foreground hidden h-8 cursor-pointer gap-1.5 px-2 text-xs lg:inline-flex lg:h-7 lg:px-2.5";

  return (
    <>
      <header
        className={cn(
          "border-border bg-card lg:bg-sidebar relative z-20 flex h-12 shrink-0 items-center gap-2 border-b px-3 select-none lg:h-11",
          barHidden && "hidden"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {!readOnly && view && <MobileViewSwitch {...view} />}
          {!readOnly && !view && (
            <Link
              to="/"
              preload={false}
              aria-label={tToolbar("homepageLabel")}
              className="text-foreground focus-visible:ring-ring -ml-3 flex size-11 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 lg:hidden"
            >
              <TrackDrawIcon className="size-6" />
            </Link>
          )}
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
                aria-label={
                  collapsed ? t("expandSidebar") : t("collapseSidebar")
                }
                aria-expanded={!collapsed}
                className={sidebarButtonClass}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {collapsed ? t("expandSidebar") : t("collapseSidebar")}
              </TooltipContent>
            </Tooltip>
          )}
          {!readOnly && <DesktopProjectTitle {...projectTitleProps} />}
          {/* Undo/Redo — hidden on mobile */}
          {!readOnly && (
            <div className="hidden shrink-0 items-center gap-1 sm:flex lg:ml-auto">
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
                  <span className="ml-1 font-mono text-[11px] opacity-80">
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
                  <span className="ml-1 font-mono text-[11px] opacity-80">
                    ⌃Y
                  </span>
                </TooltipContent>
              </Tooltip>
              <span
                aria-hidden="true"
                className="bg-border ml-1 hidden h-4 w-px lg:block"
              />
            </div>
          )}
        </div>

        <div
          data-mobile-title=""
          className={cn(
            "absolute top-1/2 flex -translate-y-1/2 items-center justify-center sm:inset-x-48 lg:hidden",
            view ? "right-13 left-30 min-[390px]:right-30" : "inset-x-14"
          )}
        >
          {readOnly ? (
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
          ) : (
            <MobileProjectTitle {...projectTitleProps} />
          )}
        </div>

        <div className="ml-auto flex h-full shrink-0 items-center gap-1">
          {readOnly && (
            <>
              <span className="hidden shrink-0 items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 sm:flex dark:text-sky-400">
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

          {!readOnly && onExport && (
            <button
              aria-label={t("export")}
              title={t("export")}
              onClick={onExport}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                headerActionClass
              )}
            >
              <Download className="size-3.5" />
              <span className="hidden min-[1200px]:inline">{t("export")}</span>
            </button>
          )}

          {onShare && (
            <button
              onClick={onShare}
              className={cn(
                buttonVariants({ size: "sm" }),
                "bg-foreground text-background hover:bg-foreground/90 hidden h-7 gap-1.5 px-2.5 text-xs lg:inline-flex"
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
            <>
              <button
                type="button"
                data-app-menu-trigger=""
                aria-expanded={showMobileAppMenu}
                onClick={() => setShowMobileAppMenu(!showMobileAppMenu)}
                className="hover:bg-muted -mr-2 inline-flex size-11 items-center justify-center rounded-md transition-colors lg:hidden"
                aria-label={t("openAppMenu")}
              >
                <MenuIcon open={showMobileAppMenu} />
              </button>
              {appMenuUsed && (
                <MobileAppMenu
                  open={showMobileAppMenu}
                  onOpenChange={setShowMobileAppMenu}
                  fullHeight={barHidden}
                  onOpenAccount={() => handleAccountOpenChange(true)}
                  onOpenProjects={onOpenProjectManager}
                  onImport={onImport}
                  onExport={onExport}
                  onShare={onShare}
                  onFeedback={openFeedback}
                />
              )}
            </>
          ) : null}

          <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
            <PopoverTrigger
              aria-label={t("settings")}
              title={t("settings")}
              className={cn(
                sidebarButtonClass,
                "group data-[state=open]:bg-muted data-[state=open]:text-foreground"
              )}
            >
              <SlidersHorizontal className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-data-[state=open]:rotate-90" />
            </PopoverTrigger>
            <PopoverContent
              aria-label={t("settings")}
              align="end"
              className="w-80 max-w-[calc(100vw-2rem)] space-y-2.5 p-3 text-xs data-[state=closed]:duration-100 data-[state=open]:duration-[180ms] data-[state=open]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none!"
            >
              <div className="px-1 pt-1 font-medium">{menu("themeLabel")}</div>
              <ThemeToggle segmented />
              <div className="flex items-center justify-between gap-2 px-1">
                {common("labels.language")}
                <LanguagePicker
                  variant="full"
                  className="hover:bg-muted border-0 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                {units("unitsLabel")}
                <MeasurementUnitToggle segmented />
              </div>
              {onOpenShortcuts && (
                <button
                  type="button"
                  className="hover:bg-muted flex w-full items-center gap-2 rounded-md p-2"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenShortcuts();
                  }}
                >
                  <Keyboard className="size-4" />
                  {t("keyboardShortcuts")}
                </button>
              )}
            </PopoverContent>
          </Popover>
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

function MobileViewSwitch({
  value,
  onChange,
}: {
  value: EditorView;
  onChange: (view: EditorView) => void;
}) {
  const t = useTranslations("editor.viewModeSwitch");
  return (
    <div
      role="group"
      aria-label={t("ariaLabel")}
      className="ml-1 flex shrink-0 lg:hidden"
    >
      {(
        [
          ["2d", MapIcon, "canvas2dShort"],
          ["3d", Box, "preview3dShort"],
        ] as const
      ).map(([view, Icon, label]) => (
        <button
          key={view}
          type="button"
          aria-pressed={value === view}
          onClick={() => {
            if (value !== view) onChange(view);
          }}
          className="group/view bg-muted focus-visible:ring-ring relative h-9 cursor-pointer p-0.75 outline-none after:absolute after:inset-x-0 after:-inset-y-1.5 first:rounded-l-[10px] last:rounded-r-[10px] focus-visible:ring-2"
        >
          <span className="text-muted-foreground group-aria-pressed/view:bg-card group-aria-pressed/view:text-foreground dark:group-aria-pressed/view:bg-border flex h-full items-center gap-1 rounded-[7px] px-1.5 text-[13px] font-semibold group-aria-pressed/view:shadow-sm">
            <Icon aria-hidden className="size-3.5" />
            {t(label)}
          </span>
        </button>
      ))}
    </div>
  );
}
