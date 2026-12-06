"use client";

import { useRef, useState } from "react";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Archive, Cloud, CloudUpload, Copy, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ProjectSyncMeta } from "@/components/editor/useAccountProjectSync";
import {
  CurrentBadge,
  DesktopActionTooltip,
  EmptyState,
  formatRelativeTime,
  getDisplayTitle,
  itemLabel,
  ProjectAvatar,
  ProjectIdCopyRow,
  SkeletonCard,
} from "./shared";

type AccountProjectItem = {
  id: string;
  title: string;
  updatedAt: string;
  shapeCount: number;
};

interface ProjectManagerAccountTabProps {
  accountProjects: AccountProjectItem[];
  loading: boolean;
  error: string | null;
  activeDesignId?: string;
  syncingProjectId?: string | null;
  projectSyncMetaById: Record<string, ProjectSyncMeta>;
  moveBlockedProjectId?: string;
  onMoveProject?: (id: string) => void;
  onOpenAccountProject?: (id: string) => void;
  onSyncProject?: (id: string) => void;
  onDuplicateAccountProject?: (id: string) => void;
  onArchiveAccountProject?: (id: string) => Promise<void>;
  onResolveConflict?: (id: string) => void;
  onOpenChange: (open: boolean) => void;
}

export function ProjectManagerAccountTab({
  accountProjects,
  loading,
  error,
  activeDesignId,
  syncingProjectId,
  projectSyncMetaById,
  moveBlockedProjectId,
  onMoveProject,
  onOpenAccountProject,
  onSyncProject,
  onDuplicateAccountProject,
  onArchiveAccountProject,
  onResolveConflict,
  onOpenChange,
}: ProjectManagerAccountTabProps) {
  const t = useTranslations("dialogs");
  const tCommon = useTranslations("common");
  const isMobile = useIsMobile();
  const [archiveProject, setArchiveProject] =
    useState<AccountProjectItem | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const submittingArchive = useRef(false);
  const confirmArchive = async () => {
    if (
      !archiveProject ||
      !onArchiveAccountProject ||
      submittingArchive.current
    )
      return;
    submittingArchive.current = true;
    setArchiving(true);
    setArchiveError(null);
    try {
      await onArchiveAccountProject(archiveProject.id);
      setArchiveProject(null);
    } catch {
      setArchiveError(t("projectManager.account.archive.failed"));
    } finally {
      submittingArchive.current = false;
      setArchiving(false);
    }
  };
  const sorted = [...accountProjects].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  if (loading) {
    return (
      <div
        className="space-y-1.5"
        aria-busy="true"
        aria-live="polite"
        role="status"
      >
        <p className="text-muted-foreground px-1 pb-1 text-[11px]">
          {t("projectManager.account.status.loadingProjects")}
        </p>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error) {
    return (
      <div className="border-destructive/20 bg-destructive/8 rounded-xl border px-4 py-3">
        <p className="text-foreground text-sm font-medium">
          {t("projectManager.account.messages.loadFailed")}
        </p>
        <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
          {t("projectManager.account.messages.loadFailedDescription")}
        </p>
        <p className="text-muted-foreground/70 mt-2 text-[11px] leading-relaxed">
          {error}
        </p>
      </div>
    );
  }

  if (sorted.length === 0) {
    return (
      <EmptyState
        icon={<Cloud className="size-6" />}
        title={t("projectManager.account.empty.noProjects")}
        description={t("projectManager.account.empty.description")}
      />
    );
  }

  return (
    <div className="divide-border/40 border-border/40 divide-y border-t">
      {sorted.map((proj) => {
        const isCurrent = proj.id === activeDesignId;
        const syncMeta = projectSyncMetaById[proj.id];
        const isSyncing =
          syncingProjectId === proj.id || syncMeta?.status === "syncing";
        const hasConflict = syncMeta?.status === "conflict";
        const hasSyncFailure = syncMeta?.status === "failed";
        const hasPendingChanges = syncMeta?.status === "pending";
        const lastSyncedAt = syncMeta?.lastSyncedAt ?? proj.updatedAt;
        const showSyncButton =
          Boolean(onSyncProject) &&
          isCurrent &&
          (hasConflict || hasSyncFailure || hasPendingChanges);
        const projectTitle = getDisplayTitle(
          proj.title,
          t("projectManager.account.fallback.untitled")
        );
        const fallbackLine = syncMeta?.fallbackSavedAt
          ? t("projectManager.account.messages.localCopySavedAfterFailure", {
              relativeTime: formatRelativeTime(syncMeta.fallbackSavedAt, t),
            })
          : null;
        const metaLine = hasConflict
          ? (syncMeta?.error ??
            t("projectManager.account.messages.conflictWarning"))
          : hasSyncFailure
            ? (fallbackLine ??
              syncMeta?.error ??
              t("projectManager.account.messages.syncError"))
            : hasPendingChanges
              ? t("projectManager.account.meta.accountCopyWaitingToSync", {
                  itemLabel: itemLabel(proj.shapeCount, t),
                })
              : t("projectManager.account.meta.accountCopySynced", {
                  itemLabel: itemLabel(proj.shapeCount, t),
                  relativeTime: formatRelativeTime(lastSyncedAt, t),
                });

        return (
          <div
            key={proj.id}
            onClick={
              onOpenAccountProject && !isCurrent
                ? () => {
                    onOpenAccountProject(proj.id);
                    onOpenChange(false);
                  }
                : undefined
            }
            className={cn(
              "flex min-h-16 items-start gap-3 px-1 py-3 transition-colors",
              isCurrent ? "bg-muted/30" : "hover:bg-muted/30 cursor-pointer"
            )}
          >
            <ProjectAvatar id={proj.id} title={projectTitle} />
            <div className="min-w-0 flex-1">
              <p className="text-foreground truncate text-sm font-medium">
                {projectTitle}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {isCurrent ? <CurrentBadge /> : null}
                <span
                  className={cn(
                    "inline-flex shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium tracking-wide",
                    isSyncing
                      ? "bg-muted text-foreground/75"
                      : hasConflict
                        ? "bg-destructive/10 text-destructive/80"
                        : hasPendingChanges
                          ? "bg-muted text-foreground/75"
                          : hasSyncFailure
                            ? "bg-destructive/10 text-destructive/80"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  {isSyncing
                    ? t("projectManager.account.status.syncing")
                    : hasConflict
                      ? t("projectManager.account.status.reviewNeeded")
                      : hasPendingChanges
                        ? tCommon("status.pending")
                        : hasSyncFailure
                          ? t("projectManager.account.status.failed")
                          : t("projectManager.account.status.synced")}
                </span>
              </div>
              <p
                className={cn(
                  "mt-1 text-[11px]",
                  hasSyncFailure
                    ? "text-destructive/80"
                    : "text-muted-foreground"
                )}
              >
                {metaLine}
              </p>
              {isCurrent ? <ProjectIdCopyRow projectId={proj.id} /> : null}
            </div>
            <div
              className="flex shrink-0 items-center gap-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              {onMoveProject ? (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={
                    isSyncing ||
                    hasConflict ||
                    hasSyncFailure ||
                    hasPendingChanges ||
                    moveBlockedProjectId === proj.id
                  }
                  aria-label={t("teamLibrary.moveProject", {
                    title: projectTitle,
                  })}
                  onClick={() => onMoveProject(proj.id)}
                >
                  <Users className="size-3.5" />
                </Button>
              ) : null}
              {showSyncButton ? (
                <button
                  type="button"
                  onClick={() => {
                    if (hasConflict) {
                      onResolveConflict?.(proj.id);
                      onOpenChange(false);
                    } else {
                      onSyncProject?.(proj.id);
                    }
                  }}
                  className="text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors"
                  aria-label={
                    hasConflict
                      ? t(
                          "projectManager.account.aria.resolveVersionConflictFor",
                          {
                            title: projectTitle,
                          }
                        )
                      : hasSyncFailure
                        ? t("projectManager.account.aria.retrySyncFor", {
                            title: projectTitle,
                          })
                        : t(
                            "projectManager.account.aria.syncPendingChangesFor",
                            {
                              title: projectTitle,
                            }
                          )
                  }
                  title={
                    hasConflict
                      ? t(
                          "projectManager.account.messages.resolveConflictFirst"
                        )
                      : hasSyncFailure
                        ? t("projectManager.account.actions.retrySync")
                        : t("projectManager.account.actions.syncPendingChanges")
                  }
                >
                  {hasConflict || hasSyncFailure ? (
                    <CloudUpload className="size-3.5" />
                  ) : (
                    <Cloud className="size-3.5" />
                  )}
                </button>
              ) : null}
              {onDuplicateAccountProject ? (
                isMobile ? (
                  <button
                    type="button"
                    aria-label={t(
                      "projectManager.account.aria.duplicateProjectFor",
                      {
                        title: projectTitle,
                      }
                    )}
                    title={t("projectManager.account.actions.duplicateProject")}
                    onClick={() => onDuplicateAccountProject(proj.id)}
                    className="text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors"
                  >
                    <Copy className="size-3.5" />
                  </button>
                ) : (
                  <DesktopActionTooltip
                    label={t("projectManager.account.actions.duplicateProject")}
                  >
                    <button
                      type="button"
                      aria-label={t(
                        "projectManager.account.aria.duplicateProjectFor",
                        {
                          title: projectTitle,
                        }
                      )}
                      onClick={() => onDuplicateAccountProject(proj.id)}
                      className="text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </DesktopActionTooltip>
                )
              ) : null}
              {onArchiveAccountProject ? (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={isSyncing || archiving}
                  aria-label={t("projectManager.account.archive.aria", {
                    title: projectTitle,
                  })}
                  title={t("projectManager.account.archive.action")}
                  onClick={() => {
                    setArchiveError(null);
                    setArchiveProject(proj);
                  }}
                >
                  <Archive className="size-3.5" />
                </Button>
              ) : null}
              {!showSyncButton && !onDuplicateAccountProject ? (
                <Cloud className="text-muted-foreground/40 size-3.5 shrink-0" />
              ) : null}
            </div>
          </div>
        );
      })}
      <ConfirmationDialog
        open={archiveProject !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveProject(null);
        }}
        title={t("projectManager.account.archive.title", {
          title: archiveProject
            ? getDisplayTitle(
                archiveProject.title,
                t("projectManager.account.fallback.untitled")
              )
            : "",
        })}
        description={t("projectManager.account.archive.sharingDescription")}
        confirmLabel={t("projectManager.account.archive.action")}
        onConfirm={() => void confirmArchive()}
        busy={archiving}
        error={archiveError}
      />
    </div>
  );
}
