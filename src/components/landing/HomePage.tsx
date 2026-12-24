import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import {
  DEFAULT_LANDING_DEMO_POSTER,
  SITE_AUTHOR,
  SITE_NAME,
  LANDING_DEMO_VIDEO_URL,
  LANDING_DEMO_MOBILE_URL,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import { Link } from "@tanstack/react-router";
import { Footer } from "@/components/landing/Footer";
import { PublicSiteHeader } from "@/components/landing/PublicSiteHeader";
import VersionTag from "@/components/VersionTag";

import {
  ArrowRight,
  Bookmark,
  Boxes,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Orbit,
  Route,
  Share2,
  Film,
  Languages,
} from "lucide-react";
import { GuideLink } from "@/app/docs/links";
import { ScreenFrame, Screenshot } from "@/components/landing/Screenshot";
import { FaqAccordion } from "@/components/landing/FaqAccordion";
import { PricingSection } from "@/components/landing/PricingSection";
import { CollaborationSection } from "@/components/landing/CollaborationSection";
import { RelatedToolsSection } from "@/components/landing/RelatedToolsSection";
import {
  Reveal,
  RevealStagger,
  RevealStaggerItem,
} from "@/components/landing/Motion";

// ── Eyebrow label ───────────────────────────────────────────────
function Eyebrow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={`text-muted-foreground flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase ${className}`}
    >
      <span className="bg-muted-foreground/50 size-1 rounded-full" />
      {children}
    </p>
  );
}

// ── Data ────────────────────────────────────────────────────────

const landingDemoPosterSrc = DEFAULT_LANDING_DEMO_POSTER;
const landingPageUrl = getSiteUrl();

const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  applicationCategory: "DesignApplication",
  operatingSystem: "Web",

  url: landingPageUrl,
  author: {
    "@type": "Organization",
    name: SITE_AUTHOR.name,
    url: SITE_AUTHOR.url,
  },
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "EUR",
  },
};

const videoObjectJsonLd = {
  "@context": "https://schema.org",
  "@type": "VideoObject",
  thumbnailUrl: [new URL(landingDemoPosterSrc, landingPageUrl).toString()],
  contentUrl: LANDING_DEMO_VIDEO_URL,
  embedUrl: landingPageUrl,
};

function LandingVideo({ className = "" }: { className?: string }) {
  const t = useTranslations("landing.hero");
  const [unavailable, setUnavailable] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !window.IntersectionObserver) return;

    // Try once so scrolling back never overrides a manual pause.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (
        video.played.length ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;

      video.muted = true;
      // Browsers can block autoplay. Keep the native play button available.
      void video.play().catch(() => {});
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, [unavailable]);

  return (
    <figure className={className}>
      <ScreenFrame>
        {unavailable ? (
          <img
            src={landingDemoPosterSrc}
            width={1280}
            height={704}
            alt={t("videoAlt")}
            className="block h-auto w-full"
          />
        ) : (
          <video
            ref={videoRef}
            aria-label={t("videoAlt")}
            aria-describedby="studio-demo-description"
            muted
            playsInline
            loop
            controls
            preload="none"
            poster={landingDemoPosterSrc}
            width={1280}
            height={704}
            className="block aspect-[20/11] h-auto w-full bg-black object-contain"
            onError={() => setUnavailable(true)}
          >
            <source
              media="(min-width: 768px)"
              src={LANDING_DEMO_VIDEO_URL}
              type="video/webm"
            />
            <source
              src={LANDING_DEMO_MOBILE_URL}
              type="video/mp4"
              onError={() => setUnavailable(true)}
            />
          </video>
        )}
      </ScreenFrame>
      <figcaption
        id="studio-demo-description"
        className={
          unavailable ? "text-muted-foreground mt-3 text-sm" : "sr-only"
        }
      >
        {t("videoDescription")}
        {unavailable && <span role="status"> {t("videoUnavailable")}</span>}
      </figcaption>
    </figure>
  );
}

// ── Page ────────────────────────────────────────────────────────
const walkthrough = [
  {
    step: "layout",
    image: "catalog",
    guide: "venue",
    icon: Route,
    accent: "blue",
  },
  {
    step: "preview",
    image: "split",
    guide: "edit-race-line",
    icon: Orbit,
    accent: "purple",
  },
  {
    step: "fineTune",
    image: "phone-check",
    guide: "track-check",
    icon: ClipboardCheck,
    accent: "green",
  },
  {
    step: "handOff",
    image: "race-pack",
    guide: "race-pack",
    icon: Share2,
    accent: "orange",
  },
] as const;

export default function Home() {
  const t = useTranslations("landing");

  const faq = (
    t.raw("faq.items") as Array<{ question: string; answer: string }>
  ).map((item, index) => ({
    q: item.question,
    a: index === 5 ? t("faq.accountAnswer") : item.answer,
  }));

  const features = [
    {
      icon: Route,
      color: "text-brand-primary-text",
      bg: "bg-brand-primary/12",
      border: "border-brand-primary/20",
      surface:
        "from-brand-primary/[0.12] via-brand-primary/[0.03] to-transparent",
      glow: "#1E93DB",
      title: t("features.trueToScale.title"),
      text: t("features.trueToScale.description"),
    },
    {
      icon: Boxes,
      color: "text-brand-secondary-text",
      bg: "bg-brand-secondary/12",
      border: "border-brand-secondary/20",
      surface:
        "from-brand-secondary/[0.13] via-brand-secondary/[0.035] to-transparent",
      glow: "#F0761D",
      title: t("features.obstacleCatalog.title"),
      text: t("features.obstacleCatalog.description"),
    },
    {
      icon: Orbit,
      color: "text-emerald-700 dark:text-emerald-400",
      bg: "bg-emerald-500/12",
      border: "border-emerald-500/20",
      surface: "from-emerald-500/[0.13] via-emerald-500/[0.035] to-transparent",
      glow: "#34d399",
      title: t("features.preview3d.title"),
      text: t("features.preview3d.description"),
    },
    {
      icon: Share2,
      color: "text-violet-700 dark:text-violet-400",
      bg: "bg-violet-500/12",
      border: "border-violet-500/20",
      surface: "from-violet-500/[0.13] via-violet-500/[0.035] to-transparent",
      glow: "#a855f7",
      title: t("features.shareLinks.title"),
      text: t("features.shareLinks.description"),
    },
    {
      icon: Bookmark,
      color: "text-amber-700 dark:text-amber-400",
      bg: "bg-amber-500/12",
      border: "border-amber-500/20",
      surface: "from-amber-500/[0.13] via-amber-500/[0.035] to-transparent",
      glow: "#f59e0b",
      title: t("features.sections.title"),
      text: t("features.sections.description"),
    },
    {
      icon: Film,
      color: "text-rose-700 dark:text-rose-400",
      bg: "bg-rose-500/12",
      border: "border-rose-500/20",
      surface: "from-rose-500/[0.13] via-rose-500/[0.035] to-transparent",
      glow: "#fb7185",
      title: t("features.export.title"),
      text: t("features.export.description"),
    },
  ];

  const faqPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  const heroPillClassName =
    "inline-flex min-h-7.5 items-center rounded-full border px-3.5 py-1 text-xs font-medium";

  return (
    <div id="top" className="bg-background text-foreground min-h-screen">
      <script
        id="software-application-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            ...softwareApplicationJsonLd,
            description: t("metadata.homeDescription"),
          }),
        }}
      />
      <script
        id="video-object-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            ...videoObjectJsonLd,
            name: t("hero.videoAlt"),
            description: t("hero.videoDescription"),
          }),
        }}
      />
      <script
        id="faq-page-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(faqPageJsonLd),
        }}
      />
      {/* ── Nav ─────────────────────────────────────────────── */}
      <PublicSiteHeader currentPage="home" />

      {/* ── Hero ────────────────────────────────────────────── */}
      <div className="relative overflow-hidden">
        {/* Ambient glow — top-left, keyed to the text column */}
        <div className="pointer-events-none absolute -top-32 left-0 h-150 w-150 rounded-full bg-[#1E93DB] opacity-[0.06] blur-[120px]" />

        <section className="relative z-10 mx-auto w-full max-w-6xl px-6 py-14 sm:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.45fr] lg:gap-16">
            {/* Left: text */}
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`border-brand-primary/25 bg-brand-primary/8 text-brand-primary-text ${heroPillClassName} gap-2`}
                >
                  <span className="bg-brand-primary size-1.5 rounded-full motion-safe:animate-pulse" />
                  {t("hero.eyebrow")}
                </span>
                <VersionTag
                  className={`${heroPillClassName} border-amber-500/30 bg-amber-500/10 font-sans text-amber-800 hover:bg-amber-500/15 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-300`}
                />
              </div>

              <h1 className="mt-5 text-[clamp(40px,11vw,58px)] leading-[1.04] font-semibold tracking-[-0.04em] sm:leading-[1.08]">
                {t("hero.headingLine1")}
                <br />
                <span className="from-brand-primary-text to-brand-primary bg-linear-to-r bg-clip-text text-transparent dark:to-sky-300">
                  {t("hero.headingLine2")}
                </span>
              </h1>

              <p className="text-muted-foreground mt-5 max-w-sm text-[15px] leading-7">
                {t("hero.description")}
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  to="/studio"
                  preload={false}
                  className="bg-brand-primary-solid inline-flex h-10 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium text-white shadow-lg shadow-[#1E93DB]/25 transition hover:brightness-90"
                >
                  {t("hero.ctaStudio")} <ArrowRight className="size-3.5" />
                </Link>
                <a
                  href="#features"
                  className="border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground inline-flex h-10 items-center justify-center gap-2 rounded-full border px-6 text-sm transition"
                >
                  {t("hero.ctaFeatures")}
                </a>
              </div>
              <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-2.5">
                {[
                  t("hero.feature1"),
                  t("hero.feature2"),
                  t("hero.feature3"),
                  t("hero.feature4"),
                ].map((item) => (
                  <li
                    key={item}
                    className="text-muted-foreground flex items-center gap-2 text-sm"
                  >
                    <span className="bg-brand-primary/15 flex size-4 shrink-0 items-center justify-center rounded-full">
                      <Check className="text-brand-primary-text size-2.5" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Right: product demo */}

            <LandingVideo className="sm:min-h-90" />
          </div>
        </section>
      </div>

      <main>
        {/* ── Features grid ────────────────────────────────── */}
        <section id="features" className="border-border/40 border-t">
          <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
            <Reveal className="mb-12">
              <Eyebrow>{t("features.sectionTitle")}</Eyebrow>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                {t("features.sectionHeading")}
              </h2>
              <p className="text-muted-foreground mt-4 max-w-2xl text-sm leading-7">
                {t("features.sectionDescription")}
              </p>
            </Reveal>

            <RevealStagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <RevealStaggerItem key={f.title} className="h-full">
                  <div
                    className={`group border-border/50 bg-card/20 hover:bg-card/45 relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border p-6 transition-all duration-300 ${f.border}`}
                  >
                    <div
                      className={`pointer-events-none absolute inset-0 bg-linear-to-br ${f.surface} opacity-80 transition-opacity duration-300 group-hover:opacity-100`}
                    />
                    {/* Per-card colour glow in the top-right corner */}
                    <div
                      className="pointer-events-none absolute -top-6 -right-6 size-28 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                      style={{ background: f.glow }}
                    />
                    <div
                      className={`relative inline-flex size-9 items-center justify-center rounded-xl border border-white/8 ${f.bg}`}
                    >
                      <f.icon className={`size-4 ${f.color}`} />
                    </div>
                    <div className="relative">
                      <h3 className="text-sm font-semibold">{f.title}</h3>
                      <p className="text-muted-foreground mt-1.5 text-sm leading-6">
                        {f.text}
                      </p>
                    </div>
                  </div>
                </RevealStaggerItem>
              ))}
            </RevealStagger>
          </div>
        </section>

        {/* ── In depth ─────────────────────────────────────── */}
        <section
          id="in-depth"
          className="border-border/40 bg-muted/[0.035] border-t"
        >
          <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
            <Reveal className="mb-12 sm:mb-20">
              <Eyebrow>{t("workflow.sectionEyebrow")}</Eyebrow>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                {t("workflow.sectionHeading")}
              </h2>
              <p className="text-muted-foreground mt-4 max-w-2xl text-sm leading-7">
                {t("workflow.sectionDescription")}
              </p>
            </Reveal>

            <div className="space-y-16 sm:space-y-28">
              {walkthrough.map(
                ({ step, image, guide, icon: Icon, accent }, index) => (
                  <Reveal key={step}>
                    <div
                      className={
                        index % 2 === 0
                          ? "grid items-center gap-8 sm:gap-10 lg:grid-cols-[1.2fr_1fr]"
                          : "grid items-center gap-8 sm:gap-10 lg:grid-cols-[1fr_1.2fr]"
                      }
                    >
                      <Screenshot
                        image={image}
                        alt={t(`docs.figures.${image}.alt`)}
                        accent={accent}
                        presentation={
                          image === "phone-check" ? "phone" : "screen"
                        }
                        className={
                          image === "phone-check"
                            ? "order-last mx-auto w-full max-w-76 lg:order-first"
                            : index % 2 === 0
                              ? "order-last lg:order-first"
                              : "order-last"
                        }
                      />
                      <div>
                        <div className="text-brand-primary-text inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.15em] uppercase">
                          <Icon aria-hidden="true" className="size-4" />{" "}
                          {t(`workflow.${step}.title`)}
                        </div>
                        <h3 className="mt-4 text-xl font-semibold tracking-tight">
                          {t(`workflow.${step}.subtitle`)}
                        </h3>
                        <p className="text-muted-foreground mt-3 text-sm leading-7">
                          {t(`workflow.${step}.description`)}
                        </p>
                        <ul className="mt-5 space-y-2.5">
                          {(t.raw(`workflow.${step}.bullets`) as string[]).map(
                            (b) => (
                              <li
                                key={b}
                                className="text-muted-foreground flex items-center gap-2.5 text-sm"
                              >
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="text-brand-primary-text size-3.5 shrink-0"
                                />{" "}
                                {b}
                              </li>
                            )
                          )}
                        </ul>
                        <GuideLink
                          slug={guide}
                          className="text-brand-primary-text mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline"
                        >
                          {t(`workflow.${step}.guide`)}{" "}
                          <ArrowRight aria-hidden="true" className="size-4" />
                        </GuideLink>
                      </div>
                    </div>
                  </Reveal>
                )
              )}
            </div>
          </div>
        </section>

        <CollaborationSection />

        <PricingSection />

        <RelatedToolsSection />

        {/* ── FAQ ──────────────────────────────────────────── */}
        <section id="faq" className="border-border/40 border-t">
          <div className="mx-auto w-full max-w-2xl px-6 py-14 sm:py-20">
            <Reveal className="mb-10">
              <Eyebrow>{t("faq.sectionTitle")}</Eyebrow>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                {t("faq.sectionHeading")}
              </h2>
            </Reveal>
            <FaqAccordion items={faq} />
          </div>
        </section>

        <section className="border-border/40 border-t">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-6 py-12 sm:flex-row sm:items-center sm:justify-between sm:py-14">
            <Reveal className="max-w-2xl">
              <div className="text-brand-primary-text mb-3 flex items-center gap-2 text-sm font-medium">
                <Languages className="size-4" />
                {t("translationCta.eyebrow")}
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">
                {t("translationCta.title")}
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-7 sm:text-base">
                {t("translationCta.description")}
              </p>
            </Reveal>
            <Reveal>
              <a
                href="https://crowdin.com/project/trackdraw"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-brand-primary-solid hover:bg-brand-primary-solid/90 inline-flex shrink-0 items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                {t("translationCta.action")}
                <ArrowRight className="size-4" />
              </a>
            </Reveal>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
