import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  Rocket,
  Ruler,
  ListChecks,
  Share2,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import { MobileDrawerHeader } from "@/components/MobileDrawer";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandLogo } from "@/components/landing/PublicSiteHeader";
import { Footer } from "@/components/landing/Footer";
import { Action, GuideLink, Studio } from "./links";
import {
  developersUrl,
  groups,
  pages,
  popular,
  slugs,
  useGuides,
} from "./catalog";
import { SearchDialog, SearchButton } from "./Search";
import { ArticleView } from "./Article";
import "./docs.css";

const symbols = [Rocket, Ruler, ListChecks, Share2, Users];
function members(group: string) {
  return slugs.filter((slug) => pages[slug].group === group);
}
function Navigation({ slug, close }: { slug?: string; close?: () => void }) {
  const catalog = useGuides();
  return (
    <nav className="docs-nav">
      {groups.map((group) => {
        const links = members(group).map((id) => (
          <GuideLink
            key={id}
            slug={id}
            current={slug === id}
            className={slug === id ? "selected" : ""}
            onClick={close}
          >
            {catalog[id].nav}
          </GuideLink>
        ));
        return close ? (
          <Collapsible
            key={group}
            defaultOpen={
              pages[slug ?? ""]?.group === group ||
              (!slug && group === groups[0])
            }
          >
            <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between font-medium">
              {catalog.groups[group]}
              <ChevronDown size={16} />
            </CollapsibleTrigger>
            <CollapsibleContent>{links}</CollapsibleContent>
          </Collapsible>
        ) : (
          <div key={group}>
            <h3>{catalog.groups[group]}</h3>
            {links}
          </div>
        );
      })}
    </nav>
  );
}

function GuideMenu({ slug }: { slug?: string }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("landing.docs");
  return (
    <Drawer open={open} direction="right" onOpenChange={setOpen}>
      <DrawerTrigger
        className="grid size-11 place-items-center lg:hidden"
        aria-label={t("menu")}
      >
        <Menu size={21} />
      </DrawerTrigger>
      <DrawerContent aria-describedby={undefined} className="guide-menu">
        <MobileDrawerHeader title={t("name")} />
        <DrawerClose
          className="absolute top-1 right-3 grid size-11 place-items-center"
          aria-label={t("close")}
        >
          <X size={20} />
        </DrawerClose>
        <div className="overflow-y-auto px-5 pb-8">
          <Link
            to="/docs"
            preload={false}
            onClick={() => setOpen(false)}
            className="block border-b py-4"
          >
            {t("browse")}
          </Link>
          <Navigation slug={slug} close={() => setOpen(false)} />
          <div className="mt-6 flex items-center gap-4">
            <Action name="developers" plain />
            <LanguagePicker className="w-auto shrink-0" />
            <ThemeToggle />
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function Home({ missing, open }: { missing?: boolean; open: () => void }) {
  const catalog = useGuides();
  const t = useTranslations("landing.docs");
  const path = useLocation({ select: (l) => l.pathname });
  return (
    <>
      <div className="docs-hero">
        <div className={"doc-wrap " + (missing ? "docs-error" : "docs-intro")}>
          <div>
            <h1 id="docs-title" tabIndex={-1}>
              {missing ? (
                t("missing")
              ) : (
                <>
                  {t("brand")} <span>{t("word")}</span>
                </>
              )}
            </h1>
            {missing && (
              <code className="mt-4 block wrap-anywhere">{path}</code>
            )}
            <p>{t(missing ? "missingIntro" : "intro")}</p>
            <SearchButton hero open={open} />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {missing ? (
                <Link className="doc-primary" to="/docs" preload={false}>
                  {t("browse")}
                </Link>
              ) : (
                <GuideLink className="doc-primary" slug="first-track">
                  {catalog["first-track"].nav}
                </GuideLink>
              )}
              <Studio outline />
            </div>
          </div>
          {!missing && (
            <img
              src="/assets/guides/hall.webp"
              width={2000}
              height={882}
              alt={t("figures.hall.alt")}
              fetchPriority="high"
            />
          )}
        </div>
      </div>
      <div className="border-y">
        <div className="doc-wrap flex flex-wrap gap-x-8 gap-y-3 py-5">
          {popular.slice(0, 3).map((slug) => (
            <GuideLink
              key={slug}
              slug={slug}
              className="hover:text-brand-primary-text inline-flex items-center gap-1.5 text-[15px] font-medium"
            >
              {catalog[slug].nav}
              <ArrowRight size={16} className="text-brand-primary-text" />
            </GuideLink>
          ))}
        </div>
      </div>
      {!missing && (
        <div className="doc-wrap py-7 md:pb-20">
          {groups.map((group, i) => {
            const Icon = symbols[i];
            return (
              <section key={group} className="doc-group">
                <div className="flex gap-3">
                  <span className="group-icon">
                    <Icon size={19} />
                  </span>
                  <div>
                    <h2>{catalog.groups[group]}</h2>
                    <p>{t(`groups.${group}`)}</p>
                  </div>
                </div>
                <div className="grid gap-5 md:grid-cols-3 md:gap-8">
                  {members(group).map((id) => (
                    <GuideLink
                      key={id}
                      slug={id}
                      className="hover:text-brand-primary-text block py-1"
                    >
                      <h3>{catalog[id].nav}</h3>
                      <p>{catalog[id].outcome}</p>
                    </GuideLink>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
export function DocsPage({
  slug,
  missing,
}: {
  slug?: string;
  missing?: boolean;
}) {
  const [search, setSearch] = useState(false);
  const open = () => setSearch(true);
  const t = useTranslations("landing.docs");
  const hash = useLocation({ select: (l) => l.hash });
  useEffect(() => {
    const focus = () => {
      const el =
        (hash && document.getElementById(hash)) ||
        document.getElementById("docs-title");
      el?.focus({ preventScroll: true });
    };
    const frame = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(frame);
  }, [slug, hash]);
  return (
    <div className="td-docs">
      <a
        href="#docs-title"
        className="focus:bg-background sr-only focus:not-sr-only focus:fixed focus:z-50"
      >
        {t("skip")}
      </a>
      <header className="bg-background/95 sticky top-0 z-30 border-b backdrop-blur">
        <div className="doc-wrap flex h-14 items-center gap-2 md:h-16 md:gap-5">
          <Link
            to="/"
            preload={false}
            className="block shrink-0 overflow-hidden max-md:w-8"
          >
            <BrandLogo className="h-8 w-auto align-middle" />
          </Link>
          <Link
            to="/docs"
            preload={false}
            className="border-l pl-3 font-medium"
          >
            {t("name")}
          </Link>
          <div className="ml-auto">
            <SearchButton open={open} />
          </div>
          <div className="hidden items-center gap-3 md:flex">
            <Action name="developers" plain />
            <LanguagePicker className="w-auto shrink-0" />
            <ThemeToggle />
          </div>
          <Studio compact />
          <GuideMenu slug={slug} />
        </div>
      </header>
      <main>
        {slug ? (
          <div className="doc-wrap doc-layout">
            <div className="docs-sidebar hidden lg:block">
              <Navigation slug={slug} />
            </div>
            <ArticleView key={slug} slug={slug} />
          </div>
        ) : (
          <Home missing={missing} open={open} />
        )}
      </main>
      <Footer developersUrl={developersUrl} />
      <SearchDialog open={search} setOpen={setSearch} />
    </div>
  );
}
