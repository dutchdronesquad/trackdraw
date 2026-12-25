import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { useTranslations } from "use-intl";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";
import { menuButton, SiteLink, type usePublicNavigation } from "./PublicNavbar";

/** Three lines that turn into a cross while the menu is open. */
function MenuIcon({ open }: { open: boolean }) {
  const line =
    "absolute left-0 h-0.5 w-4.5 rounded-full bg-current transition duration-250 motion-reduce:transition-none";
  return (
    <span aria-hidden="true" className="text-foreground relative h-3.5 w-4.5">
      <span
        className={cn(line, "top-0", open && "translate-y-1.5 rotate-45")}
      />
      <span className={cn(line, "top-1.5", open && "opacity-0")} />
      <span
        className={cn(line, "top-3", open && "-translate-y-1.5 -rotate-45")}
      />
    </span>
  );
}

/**
 * The menu below the navbar on phones and tablets. The dialog is not modal, so
 * the navbar stays usable. It covers the page below the navbar as a backdrop.
 */
export function PublicMobileMenu({
  items,
  open,
  onOpenChange,
}: {
  items: ReturnType<typeof usePublicNavigation>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("landing.header");
  const close = () => onOpenChange(false);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(width >= 896px)");
    const sync = () => {
      if (desktop.matches) onOpenChange(false);
    };
    desktop.addEventListener("change", sync);
    return () => desktop.removeEventListener("change", sync);
  }, [open, onOpenChange]);

  return (
    <Dialog.Root modal={false} open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger
        className={menuButton}
        aria-label={t("mobileNavAriaLabel")}
      >
        <MenuIcon open={open} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="public-menu fixed inset-x-0 top-16 bottom-0 z-40 outline-none"
          onOpenAutoFocus={(event) => {
            // Radix skips links and would start at the language picker.
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector("a")?.focus();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <Dialog.Title className="sr-only">
            {t("siteSectionsAriaLabel")}
          </Dialog.Title>
          <div className="public-menu-panel bg-background menu-sheet:absolute menu-sheet:inset-y-0 menu-sheet:right-0 menu-sheet:w-88 menu-sheet:rounded-none menu-sheet:border-l menu-sheet:pt-4 flex max-h-full flex-col overflow-y-auto overscroll-contain rounded-b-[20px] pt-1 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] max-[360px]:px-1">
            <nav
              aria-label={t("mobileNavAriaLabel")}
              className="menu-wide:grid menu-wide:grid-cols-2 menu-wide:gap-x-2"
            >
              {items.map((item) => (
                <SiteLink
                  key={item.key}
                  href={item.href}
                  aria-current={item.isActive ? "page" : undefined}
                  onClick={close}
                  className="hover:bg-muted aria-[current=page]:bg-brand-primary/12 aria-[current=page]:text-brand-primary-text [&_svg]:text-muted-foreground flex h-12 items-center gap-3.5 rounded-xl px-3 text-base font-medium transition-colors aria-[current=page]:font-semibold max-[360px]:px-2 [&_svg]:size-5 [&_svg]:stroke-[1.75] aria-[current=page]:[&_svg]:text-current"
                >
                  {item.icon}
                  {item.label}
                </SiteLink>
              ))}
            </nav>
            <div className="menu-sheet:mt-auto menu-wide:mt-2 menu-wide:flex menu-wide:items-center menu-wide:gap-5 mx-3 mt-2.5 max-[360px]:mx-2">
              <div className="border-border/60 menu-wide:flex-1 menu-wide:border-0 menu-wide:pt-0 flex items-center justify-between border-t pt-2">
                <LanguagePicker variant="plain" />
                <ThemeToggle segmented="icons" className="-mr-1" />
              </div>
              <Link
                to="/studio"
                preload={false}
                onClick={close}
                className="bg-brand-primary-solid menu-wide:mt-0 mt-2.5 flex h-11.5 items-center justify-center gap-2 rounded-full px-6 text-base font-medium text-white transition hover:brightness-90"
              >
                {t("openStudio")}
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
