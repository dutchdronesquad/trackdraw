import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useTranslations } from "use-intl";
import figures from "@/app/docs/figures.json";
import { GuideLink } from "@/app/docs/links";
import { SectionIntro } from "@/components/landing/SectionIntro";
import { cn } from "@/lib/utils";

interface FaqItem {
  q: string;
  a: string;
}

// Same order as faq.items: the guide and the guide figure behind each answer.
const guides = [
  { slug: "first-track", image: "new-project" },
  { slug: "venue", image: "daylight" },
  { slug: "share", image: "track-info" },
  { slug: "studio", image: "phone-plus" },
  { slug: "race-pack", image: "race-pack" },
  { slug: "cloud-projects", image: "share-embed" },
  { slug: "layout", image: "projects" },
  { slug: "track-check", image: "height" },
  { slug: "teams", image: "team" },
  { slug: "connected-apps", image: "consent" },
] as const;

function FaqFigure({ image }: { image: (typeof guides)[number]["image"] }) {
  const figure = figures[image];
  const themed = "themed" in figure;
  const portrait = figure.h > figure.w;
  // On the phone screen the track and its actions sit at the bottom.
  const fromBottom = image === "phone-plus";
  return (
    <div
      className={cn(
        "border-brand-primary/20 from-brand-primary/[0.12] via-brand-primary/[0.03] flex h-56 justify-center overflow-hidden rounded-2xl border bg-linear-to-br to-transparent px-6 sm:h-80 sm:px-10",
        fromBottom ? "items-end pb-6 sm:pb-10" : "items-start pt-6 sm:pt-10"
      )}
    >
      {(themed ? (["light", "dark"] as const) : ([null] as const)).map(
        (mode) => (
          <img
            key={mode}
            src={`/assets/guides/${figure.base}${mode ? `-${mode}` : ""}.webp`}
            alt=""
            loading="lazy"
            decoding="async"
            width={figure.w}
            height={figure.h}
            className={cn(
              "h-auto shrink-0 shadow-[0_16px_40px_-16px_rgb(2_6_23/0.45)] ring-1 ring-black/10 dark:ring-white/15",
              fromBottom ? "rounded-b-lg" : "rounded-t-lg",
              portrait ? "w-52 sm:w-68" : "w-full",
              mode === "light" && "dark:hidden",
              mode === "dark" && "hidden dark:block"
            )}
          />
        )
      )}
    </div>
  );
}

export function FaqSection({ items }: { items: FaqItem[] }) {
  const t = useTranslations("landing.faq");
  const labels = t.raw("guides") as string[];
  const [open, setOpen] = useState(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-border/40 border-t"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
        <SectionIntro
          id="faq-heading"
          eyebrow={t("sectionTitle")}
          heading={t("sectionHeading")}
        />

        {/* One list: an accordion on small screens, questions beside the answer on large ones. */}
        <div className="divide-border/60 border-border/60 relative divide-y border-y lg:min-h-140 lg:divide-y-0 lg:border-y-0">
          {items.map((item, index) => {
            const isOpen = open === index;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpen(index)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${index}`}
                  className={cn(
                    "flex min-h-14 w-full items-center justify-between gap-6 py-4 text-left text-sm font-medium transition-colors lg:w-[calc(42%-1.5rem)] lg:rounded-xl lg:border lg:px-4 lg:py-3",
                    isOpen
                      ? "lg:border-brand-primary/25 lg:bg-brand-primary/8"
                      : "lg:text-muted-foreground lg:hover:text-foreground lg:border-transparent"
                  )}
                >
                  {item.q}
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "text-muted-foreground size-4 shrink-0 transition-transform lg:-rotate-90",
                      isOpen ? "max-lg:rotate-180" : "lg:invisible"
                    )}
                  />
                </button>
                <div
                  id={`faq-answer-${index}`}
                  hidden={!isOpen}
                  className="motion-safe:animate-in motion-safe:fade-in pb-5 duration-300 lg:absolute lg:top-0 lg:right-0 lg:w-[calc(58%-1.5rem)] lg:pb-0"
                >
                  <FaqFigure image={guides[index].image} />
                  <p className="text-muted-foreground mt-5 max-w-xl text-sm leading-7">
                    {item.a}
                  </p>
                  <GuideLink
                    slug={guides[index].slug}
                    className="text-brand-primary-text mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline"
                  >
                    {labels[index]}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </GuideLink>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-x-6">
          <Link
            to="/docs"
            preload={false}
            className="text-brand-primary-text inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline"
          >
            {t("allGuides")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
          <Link
            to="/contact"
            preload={false}
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm transition-colors"
          >
            {t("contact")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
