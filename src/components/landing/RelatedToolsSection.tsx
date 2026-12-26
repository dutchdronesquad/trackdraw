import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "use-intl";
import { SectionIntro } from "@/components/landing/SectionIntro";
import { developersUrl } from "@/lib/developers-url";
import { cn } from "@/lib/utils";

/** A fictional club site with the track from the scene in the viewer. */
function ClubSite() {
  const t = useTranslations("landing.relatedTools.viewer.example");
  return (
    <div className="overflow-hidden rounded-xl bg-[#f4f7fb] text-[#15396b] shadow-[0_32px_64px_-24px_rgb(2_6_23/0.6)] ring-1 ring-black/10">
      <div className="flex h-12 items-center justify-between bg-[#15396b] px-5 text-[#f4f7fb]">
        <span className="text-sm font-bold tracking-tight">{t("club")}</span>
        <span className="flex gap-4 text-xs opacity-85">
          <span>{t("training")}</span>
          <span>{t("races")}</span>
          <span className="hidden sm:inline">{t("join")}</span>
        </span>
      </div>
      <div className="px-5 pt-5 pb-5">
        <div className="flex items-end justify-between gap-4">
          <p className="text-xl leading-tight font-bold tracking-tight sm:text-2xl">
            {t("title")}
          </p>
          <p className="shrink-0 text-xs">{t("time")}</p>
        </div>
        <div className="relative mt-4 aspect-5/3 overflow-hidden rounded-lg">
          <img
            src="/assets/landing/race-hall-viewer.webp"
            alt=""
            width={1050}
            height={630}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
          <div className="absolute top-3 left-3 flex rounded-md bg-white p-0.5 text-xs font-semibold text-slate-900 shadow-sm">
            <span className="rounded px-2 py-1">2D</span>
            <span className="rounded bg-slate-900 px-2 py-1 text-white">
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
      <div className="mx-auto w-full max-w-6xl px-6 pt-14 sm:pt-20">
        <SectionIntro
          id="related-tools-heading"
          eyebrow={t("eyebrow")}
          heading={t("heading")}
          description={t("description")}
        />
      </div>

      <div className="relative h-90 overflow-hidden sm:h-110 lg:h-[clamp(35rem,43vw,50rem)]">
        <img
          src="/assets/landing/race-hall.webp"
          alt={t("artwork.imageAlt")}
          width={2160}
          height={930}
          loading="lazy"
          decoding="async"
          className="size-full object-cover object-[12%_50%] lg:object-[50%_60%]"
        />
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-x-12 px-6 pb-14 sm:pb-20 lg:grid-cols-2">
        <div className="pt-6 lg:row-start-2 lg:pt-10">
          <h3 className="text-xl font-semibold tracking-tight">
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

        <div
          role="img"
          aria-label={t("viewer.imageAlt")}
          className="relative mt-10 lg:col-start-2 lg:row-start-1 lg:-mt-98"
        >
          <ClubSite />
        </div>

        <div className="pt-6 lg:row-start-2 lg:pt-10">
          <h3 className="text-xl font-semibold tracking-tight">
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
    </section>
  );
}
