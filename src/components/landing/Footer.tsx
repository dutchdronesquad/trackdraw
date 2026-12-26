import type { RegisteredRouter } from "@tanstack/react-router";

import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { useNow, useTranslations } from "use-intl";
import VersionTag from "@/components/VersionTag";
import { developersUrl } from "@/lib/developers-url";
import { cn } from "@/lib/utils";

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.477 2 12c0 4.418 2.865 8.167 6.839 9.49.5.092.682-.217.682-.482 0-.237-.009-.868-.014-1.703-2.782.604-3.369-1.34-3.369-1.34-.454-1.154-1.11-1.462-1.11-1.462-.908-.62.069-.607.069-.607 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0 1 12 6.836a9.59 9.59 0 0 1 2.504.337c1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.202 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.163 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047v-2.66c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
    </svg>
  );
}

const repositoryUrl = "https://github.com/dutchdronesquad/trackdraw";

const columns = [
  {
    title: "footer.productTitle",
    links: [
      { label: "footer.openStudio", href: "/studio" },
      { label: "docs.name", href: "/docs" },
      {
        label: "footer.artworkDesigner",
        href: "https://designer.trackdraw.app",
      },
      { label: "docs.developers", href: developersUrl },
      { label: "footer.releaseNotes", href: `${repositoryUrl}/releases` },
    ],
  },
  {
    title: "footer.communityTitle",
    links: [
      { label: "footer.contact", href: "/contact" },
      { label: "footer.reportIssue", href: `${repositoryUrl}/issues` },
      {
        label: "footer.translate",
        href: "https://crowdin.com/project/trackdraw",
      },
    ],
  },
  {
    title: "footer.supportTitle",
    links: [
      {
        label: "footer.githubSponsors",
        href: "https://github.com/sponsors/klaasnicolaas",
      },
      { label: "footer.kofi", href: "https://ko-fi.com/klaasnicolaas" },
    ],
  },
] as const;

// The GitHub mark has more padding inside its viewBox than the other two.
const socialLinks = [
  {
    label: "footer.github",
    href: repositoryUrl,
    Icon: GithubIcon,
    size: "size-5.5",
  },
  {
    label: "footer.instagram",
    href: "https://www.instagram.com/trackdraw.app/",
    Icon: InstagramIcon,
    size: "size-4.5",
  },
  {
    label: "footer.facebook",
    href: "https://www.facebook.com/trackdraw",
    Icon: FacebookIcon,
    size: "size-4.5",
  },
] as const;

function FooterLink({ href, children }: { href: string; children: string }) {
  const className =
    "text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm transition-colors md:min-h-8";
  if (href.startsWith("/"))
    return (
      <Link<RegisteredRouter, string, string>
        href={href}
        preload={false}
        className={className}
      >
        {children}
      </Link>
    );
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}

export function Footer() {
  const t = useTranslations("landing");
  const currentYear = useNow().getUTCFullYear();
  return (
    <footer className="border-border/40 border-t">
      <div className="mx-auto w-full max-w-6xl px-3 pt-10 min-[360px]:px-4 min-[390px]:px-6 md:pt-14">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 wrap-anywhere hyphens-none md:grid-cols-3 md:gap-x-10 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-full lg:col-span-1">
            {(["light", "dark"] as const).map((mode) => (
              <img
                key={mode}
                src={`/assets/brand/trackdraw-logo-color-${mode}bg.svg`}
                alt="TrackDraw"
                className={cn(
                  "h-8 w-auto",
                  mode === "light" ? "dark:hidden" : "hidden dark:block"
                )}
              />
            ))}
            <p className="text-muted-foreground mt-4 max-w-md text-sm leading-relaxed text-pretty lg:max-w-xs">
              {t("footer.tagline")}
            </p>
            <ul className="mt-3 -ml-3 flex">
              {socialLinks.map(({ label, href, Icon, size }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t(label)}
                    className="text-muted-foreground hover:text-foreground flex size-11 items-center justify-center transition-colors"
                  >
                    <Icon className={size} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {columns.map((column, index) => (
            <div
              key={column.title}
              // On phones the two short columns stack beside the long one.
              className={cn(index === 0 && "row-span-2 md:row-span-1")}
            >
              <h3 className="mb-1 text-sm font-semibold md:mb-2">
                {t(column.title)}
              </h3>
              <ul>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <FooterLink href={link.href}>{t(link.label)}</FooterLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <img
          src="/assets/landing/footer-track.webp"
          alt=""
          width={2304}
          height={440}
          loading="lazy"
          decoding="async"
          className="mt-8 h-32 w-full [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)] object-cover object-[36%_100%] md:mt-6 md:h-auto"
        />

        <div className="border-border text-muted-foreground flex flex-col gap-x-6 gap-y-2 border-t py-4 text-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 lg:order-last">
            <FooterLink href="/privacy">{t("footer.privacy")}</FooterLink>
            <FooterLink href="/terms">{t("footer.terms")}</FooterLink>
            <VersionTag />
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <p>
              {t.rich("footer.copyright", {
                year: currentYear,
                organization: (chunks) => (
                  <a
                    href="https://dutchdronesquad.nl"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-foreground underline-offset-4 transition-colors hover:underline"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
            <p className="flex items-center gap-1.5">
              {t("footer.madeWithPre")}{" "}
              <Heart className="size-3.5 shrink-0 fill-current text-red-500" />{" "}
              {t("footer.madeWithPost")}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
