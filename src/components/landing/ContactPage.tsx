import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Languages,
  Lightbulb,
  Mail,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/landing/Footer";
import { PublicSiteHeader } from "@/components/landing/PublicSiteHeader";

const contactEmail = "info@trackdraw.app";
const linkClassName =
  "text-brand-primary-text inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline";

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
      className="text-muted-foreground size-7 rounded-full"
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

type ContactRoute = {
  key: "github" | "faq" | "translate";
  icon: LucideIcon;
  href: string;
  external: boolean;
};

const routes: ContactRoute[] = [
  {
    key: "github",
    icon: Lightbulb,
    href: "https://github.com/dutchdronesquad/trackdraw/issues",
    external: true,
  },
  { key: "faq", icon: HelpCircle, href: "/#faq", external: false },
  {
    key: "translate",
    icon: Languages,
    href: "https://crowdin.com/project/trackdraw",
    external: true,
  },
];

export default function ContactPage() {
  const t = useTranslations("landing.contact");

  return (
    <div className="bg-background text-foreground min-h-screen overflow-x-clip">
      <PublicSiteHeader currentPage="contact" />
      <main className="relative">
        <section className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-0 h-150 w-150 rounded-full bg-[#1E93DB] opacity-[0.06] blur-[120px]"
          />
          <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pt-14 pb-10 sm:pt-20 sm:pb-14">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-muted-foreground text-[11px] font-semibold tracking-[0.2em] uppercase">
                {t("eyebrow")}
              </p>
              <h1 className="mt-4 text-[clamp(34px,9vw,56px)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance sm:leading-[1.08]">
                <span className="block">{t("headingLine1")}</span>
                <span className="from-brand-primary-text to-brand-primary mt-1.5 block bg-linear-to-r bg-clip-text pb-1 leading-[1.12] text-transparent sm:mt-0 dark:to-sky-300">
                  {t("headingLine2")}
                </span>
              </h1>
              <p className="text-muted-foreground mx-auto mt-5 max-w-xl text-[15px] leading-7">
                {t("description")}
              </p>
            </div>
          </div>
        </section>

        <section className="border-border/40 border-t">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-6 py-14 sm:flex-row sm:items-center sm:justify-between sm:py-20">
            <div className="max-w-2xl">
              <div className="text-brand-primary-text mb-3 flex items-center gap-2 text-sm font-medium">
                <Mail aria-hidden="true" className="size-4" />
                {t("email.eyebrow")}
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">
                {t("email.title")}
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-7">
                {t("email.description")}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-center">
              <Button
                asChild
                size="lg"
                className="bg-brand-primary-solid hover:bg-brand-primary-solid/90 h-11 rounded-full px-6 text-white shadow-md shadow-[#1E93DB]/20"
              >
                <a href={`mailto:${contactEmail}`}>
                  {t("email.action")} <ArrowRight aria-hidden="true" />
                </a>
              </Button>
              <p className="text-muted-foreground flex items-center gap-1 text-xs">
                {contactEmail}
                <CopyEmailButton />
              </p>
            </div>
          </div>
        </section>

        <section className="border-border/40 bg-muted/[0.035] border-t">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-14 sm:gap-10 sm:py-20 lg:grid-cols-2 lg:gap-12">
            <div className="relative h-60 overflow-hidden rounded-2xl border border-white/10 bg-zinc-100 shadow-[0_24px_60px_rgba(0,0,0,0.4)] ring-1 ring-white/5 sm:h-71">
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                src="/assets/screenshots/studio-tiny-whoop-layout.jpg"
                alt={t("studio.screenshotAlt")}
                className="absolute top-[-739px] left-0 w-[1600px] max-w-none sm:top-[-695px]"
              />
              <span
                aria-hidden="true"
                className="absolute top-48 left-2 h-9.5 w-47.5 rounded-[10px] border-2 border-[#1E93DB] shadow-[0_0_0_6px_rgba(30,147,219,0.15)] sm:top-59"
              />
            </div>
            <div>
              <div className="border-brand-primary/20 bg-brand-primary/8 text-brand-primary-text inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-[0.15em] uppercase">
                <MessageSquare aria-hidden="true" className="size-3" />
                {t("studio.eyebrow")}
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-tight">
                {t("studio.title")}
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-7">
                {t("studio.description")}
              </p>
              <ul className="mt-5 space-y-2.5">
                {(t.raw("studio.bullets") as string[]).map((bullet) => (
                  <li
                    key={bullet}
                    className="text-muted-foreground flex items-center gap-2.5 text-sm"
                  >
                    <CheckCircle2
                      aria-hidden="true"
                      className="text-brand-primary-text size-3.5 shrink-0"
                    />
                    {bullet}
                  </li>
                ))}
              </ul>
              <Link
                to="/studio"
                preload={false}
                className={`${linkClassName} mt-4`}
              >
                {t("studio.action")}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="border-border/40 border-t">
          <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
            <div className="mb-8">
              <p className="text-muted-foreground text-[11px] font-semibold tracking-[0.2em] uppercase">
                {t("more.eyebrow")}
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                {t("more.title")}
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {routes.map(({ key, icon: Icon, href, external }) => {
                const ActionIcon = external ? ArrowUpRight : ArrowRight;
                const label = (
                  <>
                    {t(`${key}.action`)}
                    <ActionIcon aria-hidden="true" className="size-4" />
                  </>
                );
                return (
                  <section
                    key={key}
                    className="border-border/50 bg-card/20 relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border p-6"
                  >
                    <div
                      aria-hidden="true"
                      className="from-brand-primary/7 pointer-events-none absolute inset-0 bg-linear-to-br to-transparent to-60% opacity-80"
                    />
                    <div className="bg-brand-primary/12 text-brand-primary-text relative inline-flex size-9 items-center justify-center rounded-xl border border-white/8">
                      <Icon aria-hidden="true" className="size-4" />
                    </div>
                    <div className="relative">
                      <h3 className="text-sm font-semibold">
                        {t(`${key}.title`)}
                      </h3>
                      <p className="text-muted-foreground mt-1.5 text-sm leading-6">
                        {t(`${key}.description`)}
                      </p>
                    </div>
                    {external ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${linkClassName} relative mt-auto min-h-8`}
                      >
                        {label}
                      </a>
                    ) : (
                      <Link<RegisteredRouter, string, string>
                        href={href}
                        preload={false}
                        className={`${linkClassName} relative mt-auto min-h-8`}
                      >
                        {label}
                      </Link>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
