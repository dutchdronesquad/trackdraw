import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Copy } from "lucide-react";
import { useTranslations } from "use-intl";
import { GuideLink } from "@/app/docs/links";
import { Button } from "@/components/ui/button";
import { ContactForm } from "@/components/landing/ContactForm";
import { Footer } from "@/components/landing/Footer";
import { PublicSiteHeader } from "@/components/landing/PublicSiteHeader";
import { contactEmail } from "@/lib/contact";

function CopyEmailButton() {
  const t = useTranslations("landing.contact.email");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    try {
      await window.navigator.clipboard.writeText(contactEmail);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={copy}
      aria-label={copied ? t("copied") : t("copy")}
      className="text-muted-foreground size-11 shrink-0 rounded-full sm:size-9"
    >
      {copied ? (
        <Check
          aria-hidden="true"
          className="text-brand-primary-text size-3.5"
        />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" />
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? t("copied") : ""}
      </span>
    </Button>
  );
}

// Position in landing.faq.items, with the guide that answers it in full.
const answers = [
  { item: 0, slug: "first-track" },
  { item: 2, slug: "share" },
  { item: 4, slug: "race-pack" },
  { item: 5, slug: "cloud-projects" },
  { item: 8, slug: "teams" },
];

const community = [
  {
    key: "github",
    href: "https://github.com/dutchdronesquad/trackdraw/issues",
  },
  { key: "translate", href: "https://crowdin.com/project/trackdraw" },
  { key: "instagram", href: "https://www.instagram.com/trackdraw.app/" },
  { key: "facebook", href: "https://www.facebook.com/trackdraw" },
] as const;

const rowClassName =
  "group flex min-h-14 items-center justify-between gap-6 py-3 text-sm";
const rowIconClassName =
  "text-muted-foreground group-hover:text-brand-primary-text size-4 shrink-0 transition-colors";

export default function ContactPage() {
  const t = useTranslations("landing.contact");
  const faq = useTranslations("landing.faq");
  const questions = faq.raw("items") as { question: string }[];

  return (
    <div className="bg-background text-foreground min-h-screen overflow-x-clip">
      <PublicSiteHeader currentPage="contact" />
      <main>
        <section className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-0 h-150 w-150 rounded-full bg-[#1E93DB] opacity-[0.06] blur-[120px]"
          />
          <div className="relative mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] px-6 pt-14 pb-14 sm:pt-20 sm:pb-20 lg:min-h-207 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-x-12">
            <div>
              <h1 className="text-[clamp(34px,9vw,56px)] leading-[1.08] font-semibold tracking-[-0.04em] text-balance">
                <span className="block">{t("headingLine1")}</span>
                <span className="from-brand-primary-text to-brand-primary block bg-linear-to-r bg-clip-text pb-1 text-transparent dark:to-sky-300">
                  {t("headingLine2")}
                </span>
              </h1>
              <p className="text-muted-foreground mt-5 max-w-md text-[15px] leading-7">
                {t("description")}
              </p>
              <p className="mt-1 flex items-center gap-1">
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-brand-primary-text inline-flex min-h-11 items-center text-[15px] font-medium hover:underline"
                >
                  {contactEmail}
                </a>
                <CopyEmailButton />
              </p>
            </div>

            {/* The race line in the picture runs on behind the form. */}
            <div
              aria-hidden="true"
              className="pointer-events-none relative -mx-6 -mb-9 aspect-7/4 overflow-hidden sm:-mb-16 lg:absolute lg:bottom-6 lg:left-[-7rem] lg:mx-0 lg:mb-0 lg:w-[43rem]"
            >
              <img
                src="/assets/landing/track-items.webp"
                alt=""
                width={1320}
                height={760}
                decoding="async"
                className="size-full mask-[linear-gradient(to_right,transparent,black_18%)] object-cover object-[50%_60%] lg:mask-[linear-gradient(to_right,transparent,black_18%,black_96%,transparent)]"
              />
            </div>

            <div className="relative lg:col-start-2 lg:row-start-1">
              <ContactForm />
            </div>
          </div>
        </section>

        <section className="border-border/40 border-t">
          <div className="mx-auto grid w-full max-w-6xl gap-x-12 gap-y-14 px-6 py-14 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                {t("community.title")}
              </h2>
              <ul className="divide-border/60 border-border/60 mt-5 divide-y border-y">
                {community.map(({ key, href }) => (
                  <li key={key}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={rowClassName}
                    >
                      <span>
                        <span className="block font-medium">
                          {t(`community.${key}.title`)}
                        </span>
                        <span className="text-muted-foreground mt-0.5 block">
                          {t(`community.${key}.description`)}
                        </span>
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className={rowIconClassName}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="max-lg:row-start-1">
              <h2 className="text-xl font-semibold tracking-tight">
                {t("answers.title")}
              </h2>
              <ul className="divide-border/60 border-border/60 mt-5 divide-y border-y">
                {answers.map(({ item, slug }) => (
                  <li key={slug}>
                    <GuideLink slug={slug} className={rowClassName}>
                      <span className="font-medium">
                        {questions[item].question}
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className={rowIconClassName}
                      />
                    </GuideLink>
                  </li>
                ))}
              </ul>
              <Link
                to="/docs"
                preload={false}
                className="text-brand-primary-text mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline"
              >
                {t("answers.allGuides")}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
