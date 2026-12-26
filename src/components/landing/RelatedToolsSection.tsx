import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "use-intl";
import { SectionIntro } from "@/components/landing/SectionIntro";
import { developersUrl } from "@/lib/developers-url";
import { cn } from "@/lib/utils";

/** The tinted panel the FAQ uses for its guide screenshots. */
function ToolPanel({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "border-brand-primary/20 from-brand-primary/[0.12] via-brand-primary/[0.03] flex h-56 justify-center overflow-hidden rounded-2xl border bg-linear-to-br to-transparent sm:h-80",
        className
      )}
    >
      {children}
    </div>
  );
}

/** A fictional club site with the same track items in the viewer. */
function ClubSite() {
  const t = useTranslations("landing.relatedTools.viewer.example");
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-t-lg bg-[#f4f7fb] text-[#15396b] shadow-[0_16px_40px_-16px_rgb(2_6_23/0.45)] ring-1 ring-black/10 dark:ring-white/15">
      <div className="flex h-9 shrink-0 items-center justify-between bg-[#15396b] px-4 text-[#f4f7fb] sm:h-10">
        <span className="text-xs font-bold tracking-tight sm:text-sm">
          {t("club")}
        </span>
        <span className="flex gap-4 text-[11px] opacity-85">
          <span>{t("training")}</span>
          <span>{t("races")}</span>
          <span className="hidden sm:inline">{t("join")}</span>
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-3">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-sm font-bold tracking-tight sm:text-base">
            {t("title")}
          </p>
          <p className="shrink-0 text-[11px]">{t("time")}</p>
        </div>
        <div className="relative mt-2.5 min-h-0 flex-1 overflow-hidden rounded-t-md">
          <img
            src="/assets/landing/track-viewer.webp"
            alt=""
            width={1530}
            height={690}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
          <div className="absolute top-2.5 left-2.5 flex rounded-md bg-white p-0.5 text-[11px] font-semibold text-slate-900 shadow-sm">
            <span className="rounded px-1.5 py-0.5">2D</span>
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-white">
              3D
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolLinks({
  children,
  href,
  github,
  className,
}: {
  children: ReactNode;
  href: string;
  github: string;
  className: string;
}) {
  const t = useTranslations("landing.relatedTools");
  return (
    <div className="mt-3 flex flex-wrap gap-x-6">
      {[
        { href, label: children, style: cn("font-medium", className) },
        { href: github, label: t("github"), style: "text-muted-foreground" },
      ].map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm transition-colors",
            link.style
          )}
        >
          {link.label}
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </a>
      ))}
    </div>
  );
}

export function RelatedToolsSection() {
  const t = useTranslations("landing.relatedTools");

  return (
    <section
      id="related-tools"
      aria-labelledby="related-tools-heading"
      className="border-border/40 border-t"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
        <SectionIntro
          id="related-tools-heading"
          eyebrow={t("eyebrow")}
          heading={t("heading")}
          description={t("description")}
        />

        <div className="grid gap-x-8 gap-y-12 lg:grid-cols-2">
          <div>
            <ToolPanel label={t("artwork.imageAlt")}>
              <img
                src="/assets/landing/track-items.webp"
                alt=""
                width={1320}
                height={760}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </ToolPanel>
            <h3 className="mt-6 text-xl font-semibold tracking-tight">
              {t("artwork.title")}
            </h3>
            <p className="text-muted-foreground mt-3 max-w-lg text-sm leading-7">
              {t("artwork.description")}
            </p>
            <ToolLinks
              href="https://designer.trackdraw.app"
              github="https://github.com/dutchdronesquad/track-assets"
              className="text-brand-primary-text"
            >
              {t("artwork.action")}
            </ToolLinks>
          </div>
          <div>
            <ToolPanel
              label={t("viewer.imageAlt")}
              className="px-6 pt-6 sm:px-10 sm:pt-10"
            >
              <ClubSite />
            </ToolPanel>
            <h3 className="mt-6 text-xl font-semibold tracking-tight">
              {t("viewer.title")}
            </h3>
            <p className="text-muted-foreground mt-3 max-w-lg text-sm leading-7">
              {t("viewer.description")}
            </p>
            <ToolLinks
              href={developersUrl}
              github="https://github.com/dutchdronesquad/track-sdk"
              className="text-brand-primary-text"
            >
              {t("viewer.action")}
            </ToolLinks>
          </div>
        </div>
      </div>
    </section>
  );
}
