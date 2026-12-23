import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";

import { useUrlSearchParams } from "@/hooks/use-url-location";

import {
  SidebarDialog,
  type SidebarDialogNavItem,
} from "@/components/SidebarDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEditor } from "@/store/editor";
import {
  buildStoredEmbedPath,
  buildStoredSharePath,
  encodeDesign,
} from "@/lib/share";
import { parseEditorView } from "@/lib/editor/view";
import { authClient } from "@/lib/auth-client";

import {
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Share2,
  Link2,
  Boxes,
  Ban,
  Loader2,
  Code2,
  Route,
  Orbit,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  classifyProductOperationFailure,
  trackProductEvent,
  type ProductEventFailureCategory,
} from "@/lib/product-events";

type ActiveShare = {
  url: string;
  shareToken: string;
  shareType: "temporary" | "published";
  expiresInDays: 7 | 30 | 90 | null;
};

type Tab = "share" | "embed" | "actions";

const SHARE_EXPIRY_OPTIONS = [
  { value: 7 as const },
  { value: 30 as const },
  { value: 90 as const },
];

const LS_ANON_SHARE_KEY = "trackdraw-anon-share";

function inferExpiryDays(expiresAt: string | null): 7 | 30 | 90 | null {
  if (!expiresAt) return null;
  const days = Math.max(
    1,
    Math.ceil(
      (new Date(expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
    )
  );
  return days <= 7 ? 7 : days <= 30 ? 30 : 90;
}

type AnonShare = {
  url: string;
  shareToken: string;
  designToken: string;
  expiresInDays: 7 | 30 | 90 | null;
};

function readAnonShare(): AnonShare | null {
  try {
    const raw =
      typeof window !== "undefined"
        ? window.localStorage.getItem(LS_ANON_SHARE_KEY)
        : null;
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<AnonShare>;
    if (
      typeof p.url !== "string" ||
      typeof p.shareToken !== "string" ||
      typeof p.designToken !== "string"
    )
      return null;
    return p as AnonShare;
  } catch {
    return null;
  }
}

function writeAnonShare(share: AnonShare) {
  try {
    window.localStorage.setItem(LS_ANON_SHARE_KEY, JSON.stringify(share));
  } catch {
    /* quota */
  }
}

function clearAnonShare() {
  try {
    window.localStorage.removeItem(LS_ANON_SHARE_KEY);
  } catch {
    /* ignore */
  }
}

function buildIframeCode(embedUrl: string, title: string) {
  return `<iframe src="${embedUrl}" title="${title}" loading="lazy" style="width:100%;height:600px;border:0;" allowfullscreen></iframe>`;
}

const shareDialogButtonClassName =
  "h-9 cursor-pointer rounded-lg px-3 text-sm shadow-none";
// Primary actions use the foreground colour, like Export and the welcome dialog.
const shareDialogPrimaryClassName =
  "bg-foreground text-background hover:bg-foreground/90";
const shareDialogSmallButtonClassName =
  "h-8 cursor-pointer rounded-lg px-3 text-xs shadow-none";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasPath?: boolean;
  projectId?: string | null;
  onExportJson?: () => void;
  onSharePublished?: () => void;
  existingShareMode?: boolean;
  teamId?: string;
  revision?: number;
}

export default function ShareDialog({
  open,
  onOpenChange,
  hasPath = false,
  projectId = null,
  onExportJson,
  onSharePublished,
  existingShareMode = false,
  teamId,
  revision,
}: ShareDialogProps) {
  const t = useTranslations("dialogs");
  const tCommon = useTranslations("common");
  const design = useEditor((s) => s.track.design);
  const searchParams = useUrlSearchParams();
  const { data: session } = authClient.useSession();

  const isAuthenticated = !!session?.user;
  const userId = session?.user?.id ?? null;

  const currentView = parseEditorView(searchParams.get("view")) ?? "2d";
  const currentDesignToken = encodeDesign(design);
  const hostname =
    typeof window !== "undefined" ? window.location.host : "trackdraw.app";
  const currentShareUrl =
    typeof window !== "undefined" ? window.location.href : null;
  const canNativeShare = typeof navigator !== "undefined" && !!navigator.share;

  const [activeTab, setActiveTab] = useState<Tab>("share");
  const [share, setShare] = useState<ActiveShare | null>(null);
  const [teamShares, setTeamShares] = useState<
    {
      token: string;
      title: string;
      expiresAt: string | null;
      shareType: "temporary" | "published";
    }[]
  >([]);

  const [loadDone, setLoadDone] = useState(existingShareMode);
  const [publishedDesignToken, setPublishedDesignToken] = useState<
    string | null
  >(null);
  const [expiresInDays, setExpiresInDays] = useState<7 | 30 | 90>(90);
  const [publishing, setPublishing] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [copied, setCopied] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [embedView, setEmbedView] = useState<"2d" | "3d">(currentView);

  const abortRef = useRef<AbortController | null>(null);

  const shareNeedsRefresh =
    !teamId &&
    share !== null &&
    publishedDesignToken !== null &&
    publishedDesignToken !== currentDesignToken;
  const expiryNeedsRefresh =
    share !== null &&
    share.shareType === "temporary" &&
    share.expiresInDays !== null &&
    expiresInDays !== share.expiresInDays;
  const linkNeedsRefresh = shareNeedsRefresh || expiryNeedsRefresh;
  const showExpirySelector = !isAuthenticated;
  const embedUrl =
    share?.shareType === "published"
      ? new URL(
          buildStoredEmbedPath(share.shareToken, embedView),
          typeof window !== "undefined"
            ? window.location.origin
            : "https://trackdraw.app"
        ).toString()
      : null;
  const iframeCode = embedUrl
    ? buildIframeCode(embedUrl, t("share.embed.iframeTitle"))
    : null;

  const showEmbedSection = isAuthenticated && !existingShareMode;
  const isAccountProjectShare = isAuthenticated && !!projectId;

  const busy = publishing || revoking;

  useEffect(() => {
    if (!open) return;

    if (existingShareMode) {
      return;
    }

    const ac = new AbortController();
    abortRef.current?.abort();
    abortRef.current = ac;

    const doLoad = async () => {
      try {
        if (userId && projectId) {
          const res = await fetch(
            teamId
              ? `/api/team-projects/publication?teamId=${encodeURIComponent(teamId)}&projectId=${encodeURIComponent(projectId)}`
              : `/api/shares?projectId=${encodeURIComponent(projectId)}`,
            { signal: ac.signal }
          );
          if (ac.signal.aborted) return;

          const data = (await res.json()) as {
            ok: boolean;
            shares?: typeof teamShares;
            share?: {
              token: string;
              expiresAt: string | null;
              shareType: "temporary" | "published";
            } | null;
          };

          if (ac.signal.aborted) return;

          if (data.ok && teamId) setTeamShares(data.shares ?? []);
          if (data.ok && data.share) {
            const s = data.share;
            const expiry = inferExpiryDays(s.expiresAt);
            setShare({
              url: new URL(
                buildStoredSharePath(s.token, currentView),
                window.location.origin
              ).toString(),
              shareToken: s.token,
              shareType: s.shareType,
              expiresInDays: expiry,
            });
            if (expiry !== null) {
              setExpiresInDays(expiry);
            }
          }
        } else {
          const stored = readAnonShare();
          if (stored && stored.designToken === currentDesignToken) {
            setShare({
              url: stored.url,
              shareToken: stored.shareToken,
              shareType: "temporary",
              expiresInDays: stored.expiresInDays,
            });
            setPublishedDesignToken(stored.designToken);
            if (stored.expiresInDays) setExpiresInDays(stored.expiresInDays);
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      } finally {
        if (!ac.signal.aborted) setLoadDone(true);
      }
    };

    void doLoad();
    return () => {
      ac.abort();
      if (abortRef.current === ac) abortRef.current = null;
    };
  }, [
    open,
    existingShareMode,
    userId,
    projectId,
    currentView,
    currentDesignToken,
    teamId,
    setShare,
  ]);

  const doPublish = async (force = false): Promise<string> => {
    setPublishing(true);
    let failureCategory: ProductEventFailureCategory = "network";
    try {
      const res = await fetch(
        teamId ? "/api/team-projects/publication" : "/api/shares",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(teamId
              ? {
                  action: "publish",
                  teamId,
                  revision,
                  ...(share?.shareType === "published"
                    ? { token: share.shareToken }
                    : {}),
                }
              : { design }),
            view: currentView,
            ...(!isAuthenticated ? { expiresInDays } : {}),
            ...(projectId ? { projectId } : {}),
          }),
        }
      );
      failureCategory = classifyProductOperationFailure(res);
      const data = (await res.json()) as
        | {
            ok: true;
            share: {
              token: string;
              path: string;
              expiresAt: string | null;
              shareType: "temporary" | "published";
            };
          }
        | { ok: false; error?: string };

      if (!data.ok)
        throw new Error(data.error ?? "Failed to create share link");

      const url = new URL(data.share.path, window.location.origin).toString();
      const expiry =
        data.share.shareType === "published"
          ? null
          : (inferExpiryDays(data.share.expiresAt) ?? expiresInDays);

      if (!teamId && force && share && share.shareToken !== data.share.token) {
        fetch(`/api/shares/${encodeURIComponent(share.shareToken)}`, {
          method: "DELETE",
        }).catch(() => {
          /* ignore */
        });
      }

      const newShare: ActiveShare = {
        url,
        shareToken: data.share.token,
        shareType: data.share.shareType,
        expiresInDays: expiry,
      };
      setShare(newShare);
      if (teamId)
        setTeamShares((previous) => [
          {
            token: data.share.token,
            title: design.title,
            expiresAt: data.share.expiresAt,
            shareType: data.share.shareType,
          },
          ...previous.filter((s) => s.token !== data.share.token),
        ]);
      setPublishedDesignToken(currentDesignToken);

      if (!userId || !projectId) {
        writeAnonShare({
          url,
          shareToken: data.share.token,
          designToken: currentDesignToken,
          expiresInDays: expiry,
        });
      }

      onSharePublished?.();
      trackProductEvent("share.created", {
        projectId: design.id,
        shareToken: data.share.token,
        properties: { share_type: data.share.shareType },
      });
      return url;
    } catch (error) {
      trackProductEvent("operation.failed", {
        projectId: design.id,
        properties: {
          operation: "share_create",
          category: failureCategory,
          surface: "editor",
        },
      });
      throw error;
    } finally {
      setPublishing(false);
    }
  };

  const handlePublish = async (force = false) => {
    try {
      await doPublish(force);
      toast.success(
        force ? t("share.success.linkUpdated") : t("share.success.linkCreated")
      );
    } catch {
      toast.error(t("share.errors.createFailed"), {
        description: t("share.errors.createFailedDescription"),
      });
    }
  };

  const handleCopy = async () => {
    try {
      const url =
        share && !linkNeedsRefresh
          ? share.url
          : await doPublish(linkNeedsRefresh);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t("share.success.linkCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("share.errors.copyFailed"), {
        description: t("share.errors.copyFailedDescription"),
      });
    }
  };

  const handleNativeShare = async () => {
    try {
      const url =
        share && !linkNeedsRefresh
          ? share.url
          : await doPublish(linkNeedsRefresh);
      await navigator.share({
        title: design.title || "TrackDraw",
        text: `Check out this FPV track: ${design.title || "Untitled"}`,
        url,
      });
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        toast.error(t("share.errors.nativeShareFailed"), {
          description: t("share.errors.nativeShareFailedDescription"),
        });
      }
    }
  };

  const handleOpenInTab = async () => {
    try {
      const url =
        share && !linkNeedsRefresh
          ? share.url
          : await doPublish(linkNeedsRefresh);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("share.errors.createFailed"), {
        description: t("share.errors.createFailedDescription"),
      });
    }
  };

  const requestShareRevocation = (token: string) =>
    fetch(
      teamId
        ? "/api/team-projects/publication"
        : `/api/shares/${encodeURIComponent(token)}`,
      {
        method: teamId ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: teamId
          ? JSON.stringify({
              action: "revoke",
              teamId,
              projectId,
              token,
            })
          : undefined,
      }
    );

  const handleRevoke = async () => {
    if (!share) return;
    setRevoking(true);
    try {
      const res = await requestShareRevocation(share.shareToken);
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "Failed to revoke link");

      setTeamShares((previous) =>
        previous.filter((s) => s.token !== share.shareToken)
      );
      setShare(null);
      setPublishedDesignToken(null);
      clearAnonShare();
      toast.success(t("share.success.linkRevoked"));
    } catch {
      toast.error(t("share.errors.revokeFailed"), {
        description: t("share.errors.revokeFailedDescription"),
      });
    } finally {
      setRevoking(false);
    }
  };

  const handleCopyEmbed = async () => {
    if (!iframeCode) return;
    try {
      await navigator.clipboard.writeText(iframeCode);
      setCopiedEmbed(true);
      toast.success(t("share.success.embedCopied"));
      setTimeout(() => setCopiedEmbed(false), 2000);
    } catch {
      toast.error(t("share.errors.embedCopyFailed"), {
        description: t("share.errors.embedCopyFailedDescription"),
      });
    }
  };

  const handleCopyCurrentUrl = async () => {
    if (!currentShareUrl) {
      toast.error(t("share.errors.unableToReadLink"), {
        description: t("share.errors.unableToReadLinkDescription"),
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(currentShareUrl);
      setCopied(true);
      toast.success(t("share.success.linkCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("share.errors.copyFailed"), {
        description: t("share.errors.copyFailedDescription"),
      });
    }
  };

  const handleNativeShareCurrentUrl = async () => {
    if (!currentShareUrl) return;
    try {
      await navigator.share({
        title: design.title || "TrackDraw",
        text: `Check out this FPV track: ${design.title || "Untitled"}`,
        url: currentShareUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        toast.error(t("share.errors.nativeShareFailed"), {
          description: t("share.errors.nativeShareFailedDescription"),
        });
      }
    }
  };

  const primaryActionLabel = share
    ? linkNeedsRefresh
      ? t("share.actions.primary.updateLink")
      : t("share.actions.primary.copyLink")
    : isAccountProjectShare
      ? t("share.actions.primary.createLink")
      : isAuthenticated
        ? t("share.actions.primary.createNewLink")
        : t("share.actions.primary.createLink");
  const PrimaryIcon = share
    ? linkNeedsRefresh
      ? Link2
      : copied
        ? Check
        : Copy
    : Link2;
  const primaryAction = share
    ? linkNeedsRefresh
      ? () => handlePublish(true)
      : handleCopy
    : () => handlePublish();

  const navItems: SidebarDialogNavItem[] = existingShareMode
    ? [
        {
          id: "share",
          label: t("share.nav.link"),
          icon: <Link2 className="size-4" />,
        },
        {
          id: "actions",
          label: tCommon("labels.actions"),
          icon: <ExternalLink className="size-4" />,
        },
      ]
    : [
        {
          id: "share",
          label: t("share.nav.link"),
          icon: <Link2 className="size-4" />,
        },
        ...(showEmbedSection
          ? [
              {
                id: "embed",
                label: t("share.nav.embed"),
                icon: <Code2 className="size-4" />,
              },
            ]
          : []),

        {
          id: "actions",
          label: tCommon("labels.actions"),
          icon: <ExternalLink className="size-4" />,
        },
      ];

  const validTabs = navItems.map((i) => i.id);
  const resolvedTab: Tab = (
    validTabs.includes(activeTab) ? activeTab : "share"
  ) as Tab;

  const contentMeta: Record<Tab, { title: string; description: string }> = {
    share: {
      title: t("share.content.share.title"),
      description: teamId
        ? t("teamPublication.description")
        : existingShareMode
          ? t("share.content.share.description.existing")
          : isAuthenticated
            ? isAccountProjectShare
              ? t("share.content.share.description.account")
              : t("share.content.share.description.separate")
            : t("share.content.share.description.anonymous"),
    },

    embed: {
      title: t("share.content.embed.title"),
      description: t("share.content.embed.description"),
    },
    actions: {
      title: tCommon("labels.actions"),
      description: existingShareMode
        ? t("share.content.actions.descriptionExisting")
        : t("share.content.actions.description"),
    },
  };

  return (
    <>
      <SidebarDialog
        open={open}
        onOpenChange={onOpenChange}
        layout="tabs"
        maxWidth="max-w-xl"
        height="max-h-[85vh]"
        title={t("share.dialog.title")}
        mobileSubtitle={t("share.dialog.mobileSubtitle")}
        navItems={navItems}
        activeItem={resolvedTab}
        onItemChange={(id) => setActiveTab(id as Tab)}
        contentTitle={contentMeta[resolvedTab].title}
        contentDescription={contentMeta[resolvedTab].description}
      >
        {teamId ? (
          <div className="border-border mb-4 space-y-2 border-b pb-4 text-sm">
            <p className="font-medium">{t("teamPublication.audience")}</p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t("teamPublication.consequences")}
            </p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t("teamPublication.snapshot")}
            </p>

            {teamShares.length > 0 && (teamShares.length > 1 || !share) ? (
              <Select
                value={share?.shareToken ?? ""}
                onValueChange={(token) => {
                  const selected = teamShares.find(
                    (item) => item.token === token
                  );
                  if (!selected) return;
                  setShare({
                    url: new URL(
                      buildStoredSharePath(token, currentView),
                      window.location.origin
                    ).toString(),
                    shareToken: token,
                    shareType: selected.shareType,
                    expiresInDays: inferExpiryDays(selected.expiresAt),
                  });
                }}
              >
                <SelectTrigger
                  aria-label={t("teamPublication.selectLink")}
                  className="w-full"
                >
                  <SelectValue placeholder={t("teamPublication.selectLink")} />
                </SelectTrigger>
                <SelectContent>
                  {teamShares.map((item) => (
                    <SelectItem key={item.token} value={item.token}>
                      {item.title} · {item.token}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>
        ) : null}
        {resolvedTab === "share" && (
          <div className="space-y-4">
            {existingShareMode ? (
              <div className="border-border/60 bg-muted/18 space-y-3 rounded-xl border p-3">
                <div className="flex items-center gap-2">
                  <div className="bg-background/70 flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/5">
                    <Link2 className="text-muted-foreground size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-foreground text-sm font-medium">
                      {t("share.currentLink.title")}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {t("share.currentLink.readOnlyReviewOn", {
                        view: currentView.toUpperCase(),
                        hostname,
                      })}
                    </p>
                  </div>
                </div>
                {currentShareUrl ? (
                  <input
                    readOnly
                    value={currentShareUrl}
                    onFocus={(e) => e.target.select()}
                    className="border-border bg-background/70 text-foreground focus:ring-ring/40 w-full min-w-0 truncate rounded-lg border px-3 py-2 font-mono text-xs outline-hidden focus:ring-1"
                  />
                ) : null}
                <Button
                  onClick={handleCopyCurrentUrl}
                  className={cn(
                    shareDialogButtonClassName,
                    shareDialogPrimaryClassName,
                    "w-full"
                  )}
                >
                  {copied ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  {t("share.actions.copyLink")}
                </Button>
              </div>
            ) : (
              <>
                {showExpirySelector ? (
                  <div className="space-y-3">
                    <div>
                      <p className="text-foreground text-sm font-medium">
                        {t("share.link.expiry.label")}
                      </p>
                      <p className="text-muted-foreground mt-1 text-[11px]">
                        {t("share.link.expiry.description")}
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {SHARE_EXPIRY_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setExpiresInDays(option.value)}
                          className={cn(
                            "border-border/60 bg-background/65 text-foreground hover:bg-muted/40 cursor-pointer rounded-lg border px-3 py-2 text-xs transition-colors",
                            expiresInDays === option.value &&
                              "border-foreground/15 bg-muted text-foreground"
                          )}
                        >
                          {t("share.link.expiry.days", { days: option.value })}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="border-border/60 bg-muted/18 rounded-xl border px-3 py-3">
                    <p className="text-foreground text-sm font-medium">
                      {isAccountProjectShare
                        ? t(
                            teamId
                              ? "teamPublication.title"
                              : "share.link.titles.savedProject"
                          )
                        : t("share.link.titles.newShare")}
                    </p>
                    <p className="text-muted-foreground mt-1 text-[12px] leading-relaxed">
                      {isAccountProjectShare
                        ? t(
                            teamId
                              ? "teamPublication.description"
                              : "share.link.descriptions.savedProject"
                          )
                        : t("share.link.descriptions.newShare")}
                    </p>
                  </div>
                )}

                <div className="border-border/60 space-y-3 border-t pt-4">
                  <div className="flex items-center gap-2">
                    <div className="bg-background/70 flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/5">
                      <Link2 className="text-muted-foreground size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground text-sm font-medium">
                        {share
                          ? share.shareType === "published"
                            ? isAccountProjectShare
                              ? t(
                                  teamId
                                    ? "teamPublication.title"
                                    : "share.link.titles.savedProject"
                                )
                              : t("share.link.titles.separatePublished")
                            : t("share.link.titles.temporary")
                          : isAuthenticated
                            ? isAccountProjectShare
                              ? t(
                                  teamId
                                    ? "teamPublication.noLink"
                                    : "share.link.titles.noSavedProject"
                                )
                              : t("share.link.titles.noSeparate")
                            : t("share.link.titles.noTemporary")}
                      </p>
                      <p className="text-muted-foreground text-[11px]">
                        {share
                          ? share.expiresInDays === null
                            ? t("share.link.lifetime.published", { hostname })
                            : t("share.link.lifetime.temporary", {
                                hostname,
                                days: share.expiresInDays,
                              })
                          : isAuthenticated
                            ? isAccountProjectShare
                              ? t("share.link.descriptions.createSavedProject")
                              : t("share.link.descriptions.createSeparate")
                            : t("share.link.descriptions.createTemporary")}
                      </p>
                    </div>
                  </div>
                  {share ? (
                    <input
                      id="share-url-input"
                      readOnly
                      value={share.url}
                      onFocus={(e) => e.target.select()}
                      className="border-border bg-background/70 text-foreground focus:ring-ring/40 w-full min-w-0 truncate rounded-lg border px-3 py-2 font-mono text-xs outline-hidden focus:ring-1"
                    />
                  ) : null}
                  {linkNeedsRefresh ? (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/8 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                      <Share2 className="mt-0.5 size-3.5 shrink-0" />
                      <span className="leading-relaxed">
                        {shareNeedsRefresh
                          ? t("share.link.warnings.outdatedDesign")
                          : t("share.link.warnings.outdatedExpiry")}
                      </span>
                    </div>
                  ) : null}
                  <div
                    className={cn(
                      "grid grid-cols-1 gap-2",
                      share &&
                        isAuthenticated &&
                        (linkNeedsRefresh
                          ? "min-[520px]:grid-cols-2"
                          : "min-[520px]:grid-cols-3")
                    )}
                  >
                    <Button
                      onClick={primaryAction}
                      disabled={busy}
                      className={cn(
                        shareDialogButtonClassName,
                        shareDialogPrimaryClassName,
                        "w-full"
                      )}
                    >
                      <PrimaryIcon className="size-4" />
                      {primaryActionLabel}
                    </Button>
                    {share && isAuthenticated ? (
                      <>
                        {!linkNeedsRefresh ? (
                          <Button
                            variant="outline"
                            onClick={() => handlePublish(true)}
                            disabled={busy}
                            className={cn(shareDialogButtonClassName, "w-full")}
                          >
                            <RefreshCw className="size-4" />
                            {t("share.actions.primary.updateLink")}
                          </Button>
                        ) : null}
                        <Button
                          variant="destructive"
                          onClick={handleRevoke}
                          disabled={busy}
                          className={cn(shareDialogButtonClassName, "w-full")}
                        >
                          <Ban className="size-4" />
                          {t("share.actions.revoke")}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {resolvedTab === "embed" && (
          <div className="space-y-4">
            {!loadDone ? (
              <div className="flex items-center gap-2">
                <Loader2 className="text-muted-foreground size-4 animate-spin" />
                <p className="text-muted-foreground text-sm">
                  {t("share.embed.state.loading")}
                </p>
              </div>
            ) : !share ? (
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
                    <Code2 className="text-muted-foreground size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-foreground text-sm font-medium">
                      {t("share.embed.publish.title")}
                    </p>
                    <p className="text-muted-foreground mt-1 text-[12px] leading-relaxed">
                      {t("share.embed.publish.description")}
                    </p>
                  </div>
                </div>
                <Button
                  onClick={() => handlePublish()}
                  disabled={busy}
                  className={cn(
                    shareDialogButtonClassName,
                    shareDialogPrimaryClassName,
                    "w-full"
                  )}
                >
                  {publishing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Link2 className="size-4" />
                  )}
                  {t("share.embed.publish.action")}
                </Button>
              </div>
            ) : share.shareType !== "published" ? (
              <div className="space-y-2">
                <p className="text-foreground text-sm font-medium">
                  {t("share.embed.temporary.title")}
                </p>
                <p className="text-muted-foreground text-[12px] leading-relaxed">
                  {t("share.embed.temporary.description")}
                </p>
              </div>
            ) : linkNeedsRefresh ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/8 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                  <Share2 className="mt-0.5 size-3.5 shrink-0" />
                  <span className="leading-relaxed">
                    {t("share.embed.refresh.message")}
                  </span>
                </div>
                <Button
                  onClick={() => handlePublish(true)}
                  disabled={busy}
                  className={cn(
                    shareDialogButtonClassName,
                    shareDialogPrimaryClassName,
                    "w-full"
                  )}
                >
                  {publishing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="size-4" />
                  )}
                  {t("share.embed.refresh.action")}
                </Button>
              </div>
            ) : iframeCode ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <Code2 className="text-muted-foreground size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-foreground text-sm font-medium">
                      {t("share.embed.code.title")}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {t("share.embed.code.description")}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-muted-foreground text-[11px] font-medium">
                    {t("share.embed.initialView.label")}
                  </p>
                  <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                    {(
                      [
                        {
                          view: "2d",
                          label: t(
                            "share.embed.initialView.options.layout2d.label"
                          ),
                          description: t(
                            "share.embed.initialView.options.layout2d.description"
                          ),
                          icon: Route,
                        },
                        {
                          view: "3d",
                          label: t(
                            "share.embed.initialView.options.preview3d.label"
                          ),
                          description: t(
                            "share.embed.initialView.options.preview3d.description"
                          ),
                          icon: Orbit,
                        },
                      ] as const
                    ).map((option) => {
                      const Icon = option.icon;
                      return (
                        <button
                          key={option.view}
                          type="button"
                          onClick={() => {
                            setEmbedView(option.view);
                            setCopiedEmbed(false);
                          }}
                          className={cn(
                            "border-border/60 bg-background/65 flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors",
                            embedView === option.view
                              ? "border-foreground/15 bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                          )}
                        >
                          <Icon className="mt-0.5 size-3.5 shrink-0" />
                          <span className="min-w-0">
                            <span className="block text-xs font-medium">
                              {option.label}
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 block text-[10px] leading-snug",
                                embedView === option.view
                                  ? "text-foreground/70"
                                  : "text-muted-foreground"
                              )}
                            >
                              {option.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-col gap-2 min-[520px]:flex-row min-[520px]:items-center min-[520px]:justify-between">
                    <div>
                      <p className="text-muted-foreground text-[11px] font-medium">
                        {t("share.embed.code.label")}
                      </p>
                      <p className="text-muted-foreground mt-0.5 text-[10px]">
                        {t("share.embed.code.selectedViewDescription")}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyEmbed}
                      className={cn(
                        shareDialogSmallButtonClassName,
                        "w-full min-[520px]:w-auto"
                      )}
                    >
                      {copiedEmbed ? (
                        <Check className="size-4" />
                      ) : (
                        <Copy className="size-4" />
                      )}
                      {t("share.embed.code.copy")}
                    </Button>
                  </div>
                  <textarea
                    readOnly
                    value={iframeCode}
                    rows={3}
                    onFocus={(e) => e.target.select()}
                    className="border-border bg-background/70 text-foreground focus:ring-ring/40 w-full min-w-0 resize-none rounded-lg border px-3 py-2 font-mono text-xs outline-hidden focus:ring-1"
                  />
                </div>
              </div>
            ) : null}
          </div>
        )}

        {resolvedTab === "actions" && (
          <div className="space-y-4">
            <div className="border-border/50 bg-muted/12 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[11px]">
              <Share2 className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
              <p className="text-muted-foreground leading-relaxed">
                {existingShareMode
                  ? t("share.actions.share.existingDescription")
                  : hasPath
                    ? t("share.actions.share.withPathDescription", {
                        view: currentView.toUpperCase(),
                      })
                    : t("share.actions.share.withoutPathDescription")}
              </p>
            </div>

            <div className="border-border/50 overflow-hidden rounded-xl border">
              {canNativeShare &&
              (existingShareMode ? !!currentShareUrl : !!share) ? (
                <button
                  onClick={
                    existingShareMode
                      ? handleNativeShareCurrentUrl
                      : handleNativeShare
                  }
                  className="border-border/40 hover:bg-muted/40 flex w-full cursor-pointer items-center gap-3 border-b px-4 py-3 text-left transition-colors"
                >
                  <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <Share2 className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground text-sm font-medium">
                      {t("share.actions.nativeShare.title")}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {t("share.actions.nativeShare.description")}
                    </p>
                  </div>
                </button>
              ) : null}

              {(existingShareMode ? !!currentShareUrl : !!share) ? (
                <button
                  onClick={
                    existingShareMode
                      ? () =>
                          currentShareUrl &&
                          window.open(
                            currentShareUrl,
                            "_blank",
                            "noopener,noreferrer"
                          )
                      : handleOpenInTab
                  }
                  className={cn(
                    "hover:bg-muted/40 flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors",
                    !existingShareMode && onExportJson
                      ? "border-border/40 border-b"
                      : ""
                  )}
                >
                  <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <ExternalLink className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground text-sm font-medium">
                      {t("share.actions.openInTab.label")}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {existingShareMode
                        ? t("share.actions.openInTab.reopenCurrent")
                        : t("share.actions.openInTab.previewLink")}
                    </p>
                  </div>
                </button>
              ) : null}

              {!existingShareMode && onExportJson ? (
                <button
                  onClick={onExportJson}
                  className="hover:bg-muted/40 flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors"
                >
                  <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <Boxes className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground text-sm font-medium">
                      {t("share.actions.exportJson.label")}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {t("share.actions.exportJson.description")}
                    </p>
                  </div>
                </button>
              ) : null}
            </div>
          </div>
        )}
      </SidebarDialog>
    </>
  );
}
