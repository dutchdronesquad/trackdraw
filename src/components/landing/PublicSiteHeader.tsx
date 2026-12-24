import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { useTranslations } from "use-intl";
import { useState } from "react";
import { ArrowRight, LogIn } from "lucide-react";
import { LanguagePicker } from "@/components/LanguagePicker";
import {
  PublicNavbar,
  PublicLinks,
  SiteLink,
  usePublicNavigation,
  PublicMenuTrigger,
  PublicMenuHeader,
} from "./PublicNavbar";
import { ThemeToggle } from "@/components/ThemeToggle";
import UserAvatar from "@/components/UserAvatar";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type PublicSiteHeaderProps = {
  currentPage?: "home" | "legal" | "contact";
};

function MenuRow({
  href,
  label,
  description,
  icon,
  isActive,
  isFirst,
  isLast,
  onClick,
}: {
  href: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  isActive: boolean;
  isFirst: boolean;
  isLast: boolean;
  onClick: () => void;
}) {
  return (
    <SiteLink
      href={href}

      onClick={onClick}
      className={cn(
        "hover:bg-muted/70 flex items-center gap-3 px-3 py-2.5 transition-colors",
        !isLast && "border-border/45 border-b",
        isFirst && "rounded-t-[0.95rem]",
        isLast && "rounded-b-[0.95rem]",
        isActive && "bg-muted/75"
      )}
    >
      <span
        className={cn(
          "bg-muted/70 text-foreground flex size-8 shrink-0 items-center justify-center rounded-lg",
          isActive && "bg-brand-primary/12 text-brand-primary-text"
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-foreground block text-[13px] font-medium">
          {label}
        </span>
        <span className="text-muted-foreground block truncate pt-0.5 text-[11px] leading-relaxed">
          {description}
        </span>
      </span>
    </SiteLink>
  );
}

function MenuSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <p className="text-muted-foreground px-1 text-[10px] font-semibold tracking-[0.16em] uppercase">
        {title}
      </p>
      <div className="border-border/60 bg-card overflow-hidden rounded-2xl border">
        {children}
      </div>
    </section>
  );
}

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
    <PublicNavbar>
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

        <div className="flex items-center gap-2 min-[896px]:hidden">
          {user ? (
            <Link<RegisteredRouter, string, string>
              href={accountHref}
              preload={false}
              aria-label={t("header.account")}
              className="inline-flex size-8 items-center justify-center"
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
              className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-8 items-center justify-center rounded-md transition-colors"
            >
              <LogIn className="size-4" />
            </Link>
          )}

          <Drawer
            open={openMobileMenu}
            direction="right"
            onOpenChange={setOpenMobileMenu}
          >
            <PublicMenuTrigger label={t("header.mobileNavAriaLabel")} />
            <DrawerContent
              aria-describedby={undefined}
              className="border-border/70 bg-background h-dvh w-[min(85vw,22rem)] max-w-none rounded-none border-l shadow-[0_18px_44px_rgba(15,23,42,0.16)]"
            >
              <div className="flex h-full flex-col">
                <PublicMenuHeader title={t("header.siteSectionsAriaLabel")} />
                <div className="flex-1 overflow-y-auto px-3 py-3">
                  <MenuSection title={t("header.mobileNavAriaLabel")}>
                    {items.map((item, index) => (
                      <MenuRow
                        key={item.key}
                        href={item.href}
                        label={item.label}
                        description={item.description}
                        icon={item.icon}
                        isActive={item.isActive}
                        isFirst={index === 0}
                        isLast={index === items.length - 1}
                        onClick={() => setOpenMobileMenu(false)}
                      />
                    ))}
                  </MenuSection>
                </div>

                <div className="border-border/60 bg-background shrink-0 border-t px-3 py-3">
                  <div className="bg-card divide-border/60 divide-y rounded-2xl px-3 py-1">
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <p className="text-[13px] font-medium">
                        {t("header.languageAriaLabel")}
                      </p>
                      <LanguagePicker
                        variant="full"
                        className="bg-muted h-8 w-36 shrink-0 border-0"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-[13px] font-medium">
                          {t("header.themeAriaLabel")}
                        </p>
                        <p className="text-muted-foreground pt-0.5 text-[11px] leading-relaxed">
                          {t("header.themeTooltip")}
                        </p>
                      </div>
                      <ThemeToggle />
                    </div>
                  </div>

                  <Link
                    to="/studio"
                    preload={false}
                    onClick={() => setOpenMobileMenu(false)}
                    className="bg-brand-primary-solid mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-white shadow-md shadow-[#1E93DB]/25 transition hover:brightness-90"
                  >
                    {t("header.openStudio")}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      </div>
    </PublicNavbar>
  );
}
