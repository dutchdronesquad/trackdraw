import { developersUrl } from "@/lib/developers-url";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Bug,
  Coffee,
  CodeXml,
  FileText,
  Heart,
  Languages,
  Mail,
  Palette,
  Pencil,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { useNow, useTranslations } from "use-intl";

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
import VersionTag from "@/components/VersionTag";

export function Footer() {
  const t = useTranslations("landing");
  const currentYear = useNow().getUTCFullYear();
  return (
    <footer className="border-border bg-muted/20 border-t">
      <div className="mx-auto max-w-6xl px-3 py-10 min-[360px]:px-4 min-[390px]:px-6 md:py-14">
        <div className="mb-10 grid gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,3fr)] lg:gap-x-12">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex">
                <span className="relative block h-8 w-35 dark:hidden">
                  <img
                    src="/assets/brand/trackdraw-logo-mono-lightbg.svg"
                    alt="TrackDraw"

                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                    }}
                  />
                </span>
                <span className="relative hidden h-8 w-35 dark:block">
                  <img
                    src="/assets/brand/trackdraw-logo-mono-darkbg.svg"
                    alt="TrackDraw"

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
              <VersionTag />
            </div>
            <p className="text-muted-foreground max-w-xs text-sm leading-relaxed">
              {t("footer.tagline")}
            </p>
          </div>

          <div className="grid grid-cols-[1fr_1fr] gap-x-3 gap-y-8 wrap-anywhere hyphens-auto sm:gap-x-6 md:grid-cols-[repeat(4,1fr)] xl:gap-x-8 max-[360px]:[&_a]:gap-1 max-[360px]:[&_svg]:size-3.5">
            <div className="space-y-3">
              <h3 className="text-foreground/65 text-xs font-semibold tracking-widest uppercase">
                {t("footer.productTitle")}
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/studio"
                    preload={false}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Pencil className="size-4 shrink-0" />
                    {t("footer.openStudio")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/docs"
                    preload={false}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2"
                  >
                    <BookOpen className="size-4" />
                    {t("docs.name")}
                  </Link>
                </li>
                <li>
                  <a
                    href="https://designer.trackdraw.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Palette aria-hidden="true" className="size-4 shrink-0" />
                    {t("footer.artworkDesigner")}
                  </a>
                </li>
                <li>
                  <a
                    href={developersUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <CodeXml aria-hidden="true" className="size-4 shrink-0" />
                    {t("docs.developers")}
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/dutchdronesquad/trackdraw/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <ScrollText className="size-4 shrink-0" />
                    {t("footer.releaseNotes")}
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/dutchdronesquad/trackdraw/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Bug className="size-4 shrink-0" />
                    {t("footer.reportIssue")}
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-foreground/65 text-xs font-semibold tracking-widest uppercase">
                {t("footer.legalTitle")}
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/privacy"
                    preload={false}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <ShieldCheck className="size-4 shrink-0" />
                    {t("footer.privacy")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    preload={false}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 wrap-normal hyphens-none transition-colors"
                  >
                    <FileText className="size-4 shrink-0" />
                    {t("footer.terms")}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-foreground/65 text-xs font-semibold tracking-widest uppercase">
                {t("footer.communityTitle")}
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/contact"
                    preload={false}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Mail aria-hidden="true" className="size-4 shrink-0" />
                    {t("footer.contact")}
                  </Link>
                </li>
                <li>
                  <a
                    href="https://github.com/dutchdronesquad/trackdraw"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <GithubIcon className="size-4 shrink-0" />
                    {t("footer.github")}
                  </a>
                </li>
                <li>
                  <a
                    href="https://crowdin.com/project/trackdraw"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Languages className="size-4 shrink-0" />
                    {t("footer.translate")}
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.facebook.com/trackdraw"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <FacebookIcon className="size-4 shrink-0" />
                    {t("footer.facebook")}
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.instagram.com/trackdraw.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <InstagramIcon className="size-4 shrink-0" />
                    {t("footer.instagram")}
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-foreground/65 text-xs font-semibold tracking-widest uppercase">
                {t("footer.supportTitle")}
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a
                    href="https://github.com/sponsors/klaasnicolaas"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Heart className="size-4 shrink-0" />
                    {t("footer.githubSponsors")}
                  </a>
                </li>
                <li>
                  <a
                    href="https://ko-fi.com/klaasnicolaas"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                  >
                    <Coffee className="size-4 shrink-0" />
                    {t("footer.kofi")}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-border text-muted-foreground flex flex-col items-center justify-between gap-3 border-t pt-6 text-sm sm:flex-row">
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
    </footer>
  );
}
