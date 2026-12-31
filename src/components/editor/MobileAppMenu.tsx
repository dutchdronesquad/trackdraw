import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Download,
  FolderOpen,
  Import,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageCircle,
  Share2,
} from "lucide-react";
import { useTranslations } from "use-intl";
import { LanguagePicker } from "@/components/LanguagePicker";
import { MenuIcon } from "@/components/MenuIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type MobileAppMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The header is hidden, so the menu starts at the top with its own close button. */
  fullHeight?: boolean;
  onOpenProjects: () => void;
  onImport: () => void;
  onExport: () => void;
  onShare: () => void;
  onFeedback: () => void;
  onOpenAccount: () => void;
};

function getUserDisplayName(
  user:
    | {
        email?: string | null;
        name?: string | null;
      }
    | null
    | undefined,
  fallback: string
) {
  return user?.name?.trim() || user?.email?.trim() || fallback;
}

function getAvatarLabel(
  user:
    | {
        email?: string | null;
        name?: string | null;
      }
    | null
    | undefined
) {
  const source = user?.name?.trim() || user?.email?.trim() || "T";
  const parts = source
    .split(/[\s@._-]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2);

  const initials = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return initials || "T";
}

function canAccessDashboard(user: unknown): boolean {
  return (
    typeof user === "object" &&
    user !== null &&
    "role" in user &&
    (user.role === "admin" || user.role === "moderator")
  );
}

const row =
  "hover:bg-muted [&_svg]:text-muted-foreground flex h-12 w-full items-center gap-3.5 rounded-xl px-3 text-left text-base font-medium transition-colors max-[360px]:px-2 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:stroke-[1.75] disabled:opacity-60";

/**
 * The menu of the mobile editor. It drops below the header like the menu of the
 * public website. The dialog is not modal, so the header button also closes it.
 */
export default function MobileAppMenu({
  open,
  onOpenChange,
  fullHeight = false,
  onOpenProjects,
  onImport,
  onExport,
  onShare,
  onFeedback,
  onOpenAccount,
}: MobileAppMenuProps) {
  const t = useTranslations("editor.mobileAppMenu");
  const common = useTranslations("common");
  const { data } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const user = data?.user;
  const close = () => onOpenChange(false);
  const run = (action: () => void) => () => {
    close();
    window.setTimeout(action, 0);
  };

  const handleSignOut = async () => {
    setSigningOut(true);

    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            close();
            window.location.href = "/studio";
          },
        },
      });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Dialog.Root modal={false} open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          tabIndex={-1}
          className={cn(
            "public-menu fixed inset-x-0 bottom-0 z-50 outline-none",
            fullHeight ? "top-0" : "top-12"
          )}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          onInteractOutside={(event) => {
            // The header button toggles the menu itself.
            const target = event.detail.originalEvent.target as Element | null;
            if (target?.closest("[data-app-menu-trigger]"))
              event.preventDefault();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="public-menu-panel bg-background menu-sheet:absolute menu-sheet:inset-y-0 menu-sheet:right-0 menu-sheet:w-88 menu-sheet:rounded-none menu-sheet:border-l menu-sheet:pt-4 flex max-h-full flex-col overflow-y-auto overscroll-contain rounded-b-[20px] pt-3 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] max-[360px]:px-1">
            <Dialog.Title className="sr-only">{t("title")}</Dialog.Title>
            {fullHeight && (
              <Dialog.Close
                aria-label={common("actions.close")}
                className="hover:bg-muted grid size-11 shrink-0 place-items-center self-end rounded-md"
              >
                <MenuIcon open />
              </Dialog.Close>
            )}
            <div className="menu-wide:grid menu-wide:grid-cols-2 menu-wide:gap-x-2">
              <button
                type="button"
                className={row}
                onClick={run(onOpenProjects)}
              >
                <FolderOpen aria-hidden />
                {t("projectsLabel")}
              </button>
              <button type="button" className={row} onClick={run(onImport)}>
                <Import aria-hidden />
                {t("importLabel")}
              </button>
              <button type="button" className={row} onClick={run(onExport)}>
                <Download aria-hidden />
                {t("exportLabel")}
              </button>
              <button type="button" className={row} onClick={run(onFeedback)}>
                <MessageCircle aria-hidden />
                {t("feedbackLabel")}
              </button>
              {canAccessDashboard(user) && (
                <Link
                  to="/dashboard"
                  preload={false}
                  onClick={close}
                  className={row}
                >
                  <LayoutDashboard aria-hidden />
                  {t("dashboardLabel")}
                </Link>
              )}
              {user ? (
                <div className="flex items-center">
                  <button
                    type="button"
                    className={cn(row, "min-w-0 flex-1")}
                    onClick={run(onOpenAccount)}
                  >
                    <span
                      aria-hidden
                      className="bg-foreground text-background -mx-1 grid size-7 shrink-0 place-items-center rounded-full text-xs"
                    >
                      {getAvatarLabel(user)}
                    </span>
                    <span className="truncate">
                      {getUserDisplayName(user, t("trackdrawAccount"))}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    aria-label={signingOut ? t("signingOut") : t("signOut")}
                    className="text-muted-foreground hover:text-foreground hover:bg-muted grid size-11 shrink-0 place-items-center rounded-xl disabled:opacity-60"
                  >
                    <LogOut aria-hidden className="size-5 stroke-[1.75]" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  preload={false}
                  onClick={close}
                  className={row}
                >
                  <LogIn aria-hidden />
                  {t("signIn")}
                </Link>
              )}
            </div>
            <div className="menu-sheet:mt-auto menu-wide:mt-2 menu-wide:flex menu-wide:items-center menu-wide:gap-5 mx-3 mt-2.5 max-[360px]:mx-2">
              <div className="border-border/60 menu-wide:flex-1 menu-wide:border-0 menu-wide:pt-0 flex items-center justify-between border-t pt-2">
                <LanguagePicker variant="plain" />
                <ThemeToggle segmented="icons" className="-mr-1" />
              </div>
              <button
                type="button"
                onClick={run(onShare)}
                className="bg-brand-primary-solid menu-wide:mt-0 menu-wide:w-auto mt-2.5 flex h-11.5 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-medium text-white transition hover:brightness-90"
              >
                <Share2 aria-hidden className="size-4.5" />
                {t("shareLabel")}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
