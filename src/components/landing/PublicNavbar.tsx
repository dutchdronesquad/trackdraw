import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Compass,
  Home,
  ListChecks,
  Mail,
  Menu,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import {
  DrawerClose,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

function BrandLogo({ markOnly = false }: { markOnly?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 shrink-0 sm:h-9",
        markOnly && "w-8 overflow-hidden sm:w-9"
      )}
    >
      <span className="relative block aspect-17/4 h-full shrink-0 dark:hidden">
        <img
          src="/assets/brand/trackdraw-logo-color-lightbg.svg"
          alt="TrackDraw"

          fetchPriority="high"
          loading="eager"

          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
      </span>
      <span className="relative hidden aspect-17/4 h-full shrink-0 dark:block">
        <img
          src="/assets/brand/trackdraw-logo-color-darkbg.svg"
          alt="TrackDraw"

          fetchPriority="high"
          loading="eager"

          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
      </span>
    </span>
  );
}

const bar =
  "flex h-16 w-full items-center justify-between px-6 max-[360px]:px-3";

export function PublicNavbar({
  children,
  markOnly = false,
}: {
  children: ReactNode;
  markOnly?: boolean;
}) {
  const t = useTranslations("landing.header");
  return (
    <header className="border-border/40 bg-background/75 sticky top-0 z-50 border-b backdrop-blur-xl backdrop-saturate-150">
      <nav className={cn(bar, "mx-auto max-w-6xl")}>
        <Link
          to="/"
          preload={false}
          aria-label={t("logoAriaLabel")}
          className="flex min-h-11 shrink-0 items-center"
        >
          <BrandLogo markOnly={markOnly} />
        </Link>
        {children}
      </nav>
    </header>
  );
}

const menuButton =
  "text-muted-foreground hover:text-foreground hover:bg-muted -mr-3 grid size-11 shrink-0 place-items-center rounded-md transition-colors";

export function PublicMenuTrigger({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <DrawerTrigger className={cn(menuButton, className)} aria-label={label}>
      <Menu size={20} />
    </DrawerTrigger>
  );
}

export function PublicMenuHeader({
  title,
  docs = false,
}: {
  title: string;
  docs?: boolean;
}) {
  const t = useTranslations("common.actions");
  return (
    <div className="border-border/40 shrink-0 border-b">
      <DrawerHeader className={cn(bar, "flex-row py-0")}>
        <DrawerTitle className="flex items-center">
          <span aria-hidden="true" className="flex">
            <BrandLogo markOnly={docs} />
          </span>
          <span className={docs ? "ml-3 border-l pl-3 font-medium" : "sr-only"}>
            {title}
          </span>
        </DrawerTitle>
        <DrawerClose className={menuButton} aria-label={t("close")}>
          <X size={20} />
        </DrawerClose>
      </DrawerHeader>
    </div>
  );
}

type NavItem = {
  key: "home" | "features" | "faq" | "docs" | "contact";
  label: string;
  description: string;
  icon: ReactNode;
  homeHref: string;
  fallbackHref: string;
};

export function SiteLink({
  href,
  children,
  ...props
}: Pick<React.ComponentProps<"a">, "className" | "children" | "onClick"> & {
  href: string;
}) {
  if (href === "/" || href === "/contact" || href === "/docs")
    return (
      <Link to={href} preload={href === "/docs" ? "intent" : false} {...props}>
        {children}
      </Link>
    );
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

export function usePublicNavigation(
  currentPage: "home" | "legal" | "contact" | "docs"
) {
  const t = useTranslations("landing");
  const navItems: NavItem[] = [
    {
      key: "home",
      description: t("header.homeTooltip"),
      icon: <Home className="size-4" />,
      label: t("header.homeAriaLabel"),
      homeHref: "#top",
      fallbackHref: "/",
    },
    {
      key: "features",
      description: t("header.featuresTooltip"),
      icon: <Compass className="size-4" />,
      label: t("header.featuresNav"),
      homeHref: "#features",
      fallbackHref: "/#features",
    },
    {
      key: "docs",
      label: t("docs.name"),
      description: t("header.docsTooltip"),
      icon: <BookOpen className="size-4" />,
      homeHref: "/docs",
      fallbackHref: "/docs",
    },
    {
      key: "faq",
      description: t("header.faqTooltip"),
      icon: <ListChecks className="size-4" />,
      label: t("header.faqNav"),
      homeHref: "#faq",
      fallbackHref: "/#faq",
    },
    {
      key: "contact",
      description: t("header.contactTooltip"),
      icon: <Mail className="size-4" />,
      label: t("header.contactNav"),
      homeHref: "/contact",
      fallbackHref: "/contact",
    },
  ];

  return navItems.map((item) => ({
    ...item,
    href: currentPage === "home" ? item.homeHref : item.fallbackHref,
    isActive: currentPage === item.key,
  }));
}

export function PublicLinks({
  items,
  className,
  onClick,
}: {
  items: ReturnType<typeof usePublicNavigation>;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      className={cn(
        "text-muted-foreground flex items-center gap-x-4 text-sm lg:gap-x-7",
        className
      )}
    >
      {items.map((item) => (
        <SiteLink
          key={item.key}
          href={item.href}
          onClick={onClick}
          className={cn(
            "hover:text-foreground inline-flex min-h-11 items-center whitespace-nowrap transition-colors",
            item.isActive && "text-foreground"
          )}
        >
          {item.label}
        </SiteLink>
      ))}
    </div>
  );
}
