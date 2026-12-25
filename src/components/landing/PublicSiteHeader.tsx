import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { useTranslations } from "use-intl";
import { useState } from "react";
import { ArrowRight, LogIn } from "lucide-react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { PublicNavbar, PublicLinks, usePublicNavigation } from "./PublicNavbar";
import { PublicMobileMenu } from "./PublicMobileMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import UserAvatar from "@/components/UserAvatar";
import { authClient } from "@/lib/auth-client";

type PublicSiteHeaderProps = {
  currentPage?: "home" | "legal" | "contact";
};

export function PublicSiteHeader({
  currentPage = "home",
}: PublicSiteHeaderProps) {
  const t = useTranslations("landing");
  const [openMobileMenu, setOpenMobileMenu] = useState(false);
  const { data: session } = authClient.useSession();
  const user = session?.user ?? null;
  const accountHref =
    user?.role === "moderator" || user?.role === "admin"
      ? "/dashboard"
      : "/studio";

  const items = usePublicNavigation(currentPage);
  return (
    <PublicNavbar menuOpen={openMobileMenu}>
      <PublicLinks items={items} className="hidden min-[896px]:flex" />
      <div className="flex items-center">
        <div className="hidden items-center gap-3 min-[896px]:flex">
          <div className="flex items-center gap-1">
            <LanguagePicker />
            <div className="flex h-8 w-10 items-center justify-center">
              <ThemeToggle />
            </div>
          </div>

          <div className="bg-border/60 h-5 w-px" aria-hidden="true" />

          <div className="flex items-center gap-3">
            {user ? (
              <Link<RegisteredRouter, string, string>
                href={accountHref}
                preload={false}
                aria-label={t("header.account")}
                className="text-muted-foreground hover:text-foreground inline-flex h-9 items-center gap-2 rounded-full px-1 transition-colors"
              >
                <UserAvatar
                  name={user.name}
                  email={user.email}
                  className="size-7 text-[11px]"
                />
              </Link>
            ) : (
              <Link
                to="/login"
                preload={false}
                className="text-muted-foreground hover:text-foreground inline-flex h-9 items-center px-1 text-sm font-medium transition-colors"
              >
                {t("header.login")}
              </Link>
            )}
            <Link
              to="/studio"
              preload={false}
              className="bg-brand-primary-solid inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-white shadow-md shadow-[#1E93DB]/30 transition hover:brightness-90"
            >
              {t("header.openStudio")} <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <div className="flex items-center min-[896px]:hidden">
          {user ? (
            <Link<RegisteredRouter, string, string>
              href={accountHref}
              preload={false}
              aria-label={t("header.account")}
              className="inline-flex size-11 items-center justify-center"
            >
              <UserAvatar
                name={user.name}
                email={user.email}
                className="size-7 text-[11px]"
              />
            </Link>
          ) : (
            <Link
              to="/login"
              preload={false}
              aria-label={t("header.login")}
              className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-11 items-center justify-center rounded-md transition-colors"
            >
              <LogIn className="size-5" />
            </Link>
          )}

          <PublicMobileMenu
            items={items}
            open={openMobileMenu}
            onOpenChange={setOpenMobileMenu}
          />
        </div>
      </div>
    </PublicNavbar>
  );
}
