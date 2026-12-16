import { Link } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { ChevronDown, FolderOpen, House, Pencil, Save } from "lucide-react";

import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface ProjectTitleStatus {
  icon: ReactNode;
  word: string;
  label: string;
  toneClassName: string;
  onRetry?: () => void;
  retryLabel?: string;
}

interface ProjectTitleProps {
  /** Title shown in the header, including the untitled fallback. */
  title: string;
  /** Raw project title used to prefill the rename field. */
  editableTitle: string;
  onRename?: (title: string) => void;
  status?: ProjectTitleStatus;
  onSaveSnapshot?: () => void;
  saveLabel?: string;
  onOpenProjectManager?: () => void;
}

function TitleInput({
  initialValue,
  onCommit,
  onCancel,
  className,
}: {
  initialValue: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
  className?: string;
}) {
  const t = useTranslations("editor.header");
  const [value, setValue] = useState(initialValue);
  const settledRef = useRef(false);

  const commit = () => {
    if (settledRef.current) return;
    settledRef.current = true;
    onCommit(value);
  };
  const cancel = () => {
    if (settledRef.current) return;
    settledRef.current = true;
    onCancel();
  };

  return (
    <input
      autoFocus
      aria-label={t("projectTitleLabel")}
      value={value}
      maxLength={120}
      onChange={(event) => setValue(event.target.value)}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={commit}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
      className={cn(
        "border-input bg-background text-foreground focus-visible:ring-ring h-7 min-w-0 rounded-md border px-2 text-[13px] font-medium outline-none focus-visible:ring-1",
        className
      )}
    />
  );
}

function useRenameState(
  editableTitle: string,
  onRename?: (title: string) => void
) {
  const [editing, setEditing] = useState(false);
  const commit = (value: string) => {
    const trimmed = value.trim();
    if (trimmed && trimmed !== editableTitle.trim()) {
      onRename?.(trimmed);
    }
    setEditing(false);
  };
  return {
    editing,
    startEditing: () => setEditing(true),
    commit,
    cancel: () => setEditing(false),
  };
}

function StatusIndicator({
  status,
  compact = false,
}: {
  status: ProjectTitleStatus;
  compact?: boolean;
}) {
  const canRetry = Boolean(status.onRetry);
  return (
    <Tooltip>
      <TooltipTrigger
        onClick={canRetry ? status.onRetry : undefined}
        aria-label={canRetry ? status.retryLabel : status.label}
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-md transition-colors",
          compact ? "px-0.5 text-[10px] leading-3" : "px-1 py-0.5 text-[11px]",
          canRetry && "hover:bg-destructive/10 cursor-pointer",
          status.toneClassName
        )}
      >
        {status.icon}
        <span>{status.word}</span>
      </TooltipTrigger>
      <TooltipContent>{status.label}</TooltipContent>
    </Tooltip>
  );
}

/** Desktop: project name next to the sidebar toggle, click to rename. */
export function DesktopProjectTitle({
  title,
  editableTitle,
  onRename,
  status,
}: ProjectTitleProps) {
  const t = useTranslations("editor.header");
  const rename = useRenameState(editableTitle, onRename);

  return (
    <div className="hidden min-w-0 items-center gap-1.5 lg:flex">
      <div className="bg-border/80 mr-0.5 h-4 w-px shrink-0" />
      {rename.editing ? (
        <TitleInput
          initialValue={editableTitle}
          onCommit={rename.commit}
          onCancel={rename.cancel}
          className="w-72 max-w-full"
        />
      ) : onRename ? (
        <Tooltip>
          <TooltipTrigger
            onClick={rename.startEditing}
            aria-label={t("renameProject")}
            className="group/title text-foreground hover:bg-muted flex h-7 min-w-0 cursor-text items-center gap-1.5 rounded-md px-2 text-[13px] font-medium transition-colors"
          >
            <span className="max-w-80 truncate">{title}</span>
            <Pencil className="text-muted-foreground size-3 shrink-0 opacity-0 transition-opacity group-hover/title:opacity-100 group-focus-visible/title:opacity-100" />
          </TooltipTrigger>
          <TooltipContent>{t("renameProject")}</TooltipContent>
        </Tooltip>
      ) : (
        <span className="text-foreground max-w-80 truncate px-2 text-[13px] font-medium">
          {title}
        </span>
      )}
      {status ? <StatusIndicator status={status} /> : null}
    </div>
  );
}

/** Mobile: name and status in the header centre; tap opens the project menu. */
export function MobileProjectTitle({
  title,
  editableTitle,
  onRename,
  status,
  onSaveSnapshot,
  saveLabel,
  onOpenProjectManager,
}: ProjectTitleProps) {
  const t = useTranslations("editor.header");
  const tCommon = useTranslations("common.actions");
  const tToolbar = useTranslations("editor.toolbar");
  const rename = useRenameState(editableTitle, onRename);
  // Start editing only after the menu has closed and settled focus, so the
  // menu's focus return cannot blur (and commit) the fresh input.
  const renameRequestedRef = useRef(false);

  if (rename.editing) {
    return (
      <TitleInput
        initialValue={editableTitle}
        onCommit={rename.commit}
        onCancel={rename.cancel}
        className="h-8 w-44 text-center text-sm"
      />
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("projectMenu", { title })}
        className="active:bg-muted flex max-w-44 min-w-0 flex-col items-center rounded-md px-2 py-0.5 outline-none"
      >
        <span className="text-foreground flex max-w-full min-w-0 items-center gap-0.5 text-sm leading-[18px] font-semibold">
          <span className="truncate">{title}</span>
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
        </span>
        {status ? (
          <span
            className={cn(
              "flex items-center gap-1 text-[11px] leading-[14px]",
              status.toneClassName
            )}
          >
            {status.icon}
            {status.word}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        sideOffset={6}
        className="w-60"
        onCloseAutoFocus={(event) => {
          if (!renameRequestedRef.current) return;
          renameRequestedRef.current = false;
          event.preventDefault();
          rename.startEditing();
        }}
      >
        {onRename ? (
          <DropdownMenuItem
            onSelect={() => {
              renameRequestedRef.current = true;
            }}
          >
            <Pencil />
            {tCommon("rename")}
          </DropdownMenuItem>
        ) : null}
        {onSaveSnapshot ? (
          <DropdownMenuItem onSelect={onSaveSnapshot}>
            <Save />
            {saveLabel ?? t("saveSnapshot")}
          </DropdownMenuItem>
        ) : null}
        {onOpenProjectManager ? (
          <DropdownMenuItem onSelect={onOpenProjectManager}>
            <FolderOpen />
            {t("allProjects")}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/" preload={false}>
            <House />
            {tToolbar("homepageLabel")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
