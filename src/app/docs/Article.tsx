import { Fragment, useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Smartphone,
  Info,
  TriangleAlert,
} from "lucide-react";
import { useTranslations, useLocale } from "use-intl";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import { pages, slugs, useGuides } from "./catalog";
import { GuideLink, Action } from "./links";
import { Figure, Rich } from "./Figure";

export function ArticleView({ slug }: { slug: string }) {
  const catalog = useGuides();
  const article = catalog[slug],
    page = pages[slug];
  const t = useTranslations("landing.docs");
  const locale = useLocale();
  const [active, setActive] = useState(page.sections[0]);
  const [open, setOpen] = useState(false);
  const index = slugs.indexOf(slug);
  useEffect(() => {
    function update() {
      const ids = page.sections.filter(
        (id) =>
          (document.getElementById(id)?.getBoundingClientRect().top ??
            Infinity) <= 145
      );
      setActive(ids.at(-1) ?? page.sections[0]);
    }
    const frame = requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
    };
  }, [page]);
  const list = (
    <nav className="doc-toc">
      {page.sections.map((id) => (
        <a
          key={id}
          href={"#" + id}
          aria-current={active === id ? "location" : undefined}
          onClick={() => {
            if (open) {
              setOpen(false);
              requestAnimationFrame(() =>
                document.getElementById(id)?.scrollIntoView()
              );
            }
          }}
        >
          {article.sections[id].heading}
        </a>
      ))}
    </nav>
  );
  return (
    <>
      <Collapsible
        className="doc-bar xl:hidden"
        open={open}
        onOpenChange={setOpen}
      >
        <CollapsibleTrigger className="flex min-h-12 w-full items-center gap-2 text-left text-sm">
          <strong>{t("contents")}</strong>
          <span className="text-muted-foreground flex-1">
            {article.sections[active].heading}
          </span>
          <ChevronDown size={16} />
        </CollapsibleTrigger>
        <CollapsibleContent>{list}</CollapsibleContent>
      </Collapsible>
      <article
        className="doc-article"
        lang={article.language === "en-US" ? "en" : article.language}
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <Link to="/docs" preload={false}>
                {t("name")}
              </Link>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>{catalog.groups[page.group]}</BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {locale !== "en" && article.language === "en-US" && (
          <p lang={locale} className="text-muted-foreground mt-4 text-sm">
            {t("fallback")}
          </p>
        )}
        <h1 id="docs-title" tabIndex={-1}>
          {article.title}
        </h1>
        <p className="doc-lead">{article.intro}</p>
        {page.sections.map((id) => {
          const section = article.sections[id],
            image = page.images?.[id],
            action = page.links?.[id];
          return (
            <section key={id}>
              <h2 id={id} tabIndex={-1}>
                <a href={"#" + id}>{section.heading}</a>
              </h2>
              {section.steps && (
                <ol>
                  {section.steps.map((step, i) => (
                    <li key={i}>
                      <Rich value={step} />
                    </li>
                  ))}
                </ol>
              )}
              {image?.after === 0 && <Figure id={image.id} />}
              {section.body?.split("\n\n").map((p, i) => (
                <Fragment key={i}>
                  <p>
                    <Rich value={p} />
                  </p>
                  {image?.after === i + 1 && <Figure id={image.id} />}
                </Fragment>
              ))}
              {section.phone && (
                <p className="doc-note">
                  <Smartphone />
                  <span>
                    <Rich value={section.phone} />
                  </span>
                </p>
              )}
              {section.tip && (
                <p className="doc-note">
                  <Info />
                  <span>
                    <Rich value={section.tip} />
                  </span>
                </p>
              )}
              {section.warning && (
                <p className="doc-warning">
                  <TriangleAlert />
                  <span>
                    <Rich value={section.warning} />
                  </span>
                </p>
              )}
              {action && (
                <div>
                  <Action name={action} />
                </div>
              )}
            </section>
          );
        })}
        <div className="mt-16 flex flex-wrap items-baseline gap-4 border-t pt-6 text-sm">
          <strong>{t("related")}</strong>
          {page.related.map((id) => (
            <GuideLink
              key={id}
              slug={id}
              className="text-brand-primary-text underline underline-offset-4"
            >
              {catalog[id].nav}
            </GuideLink>
          ))}
        </div>
        <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          {[-1, 1].map((offset) => {
            const id = slugs[index + offset];
            return id ? (
              <GuideLink
                key={id}
                slug={id}
                className={
                  "hover:border-brand-primary-text rounded-xl border p-4 " +
                  (offset === 1 ? "text-right sm:col-start-2" : "")
                }
              >
                <span
                  className={
                    "text-muted-foreground mb-1 flex items-center gap-2 " +
                    (offset === 1 ? "justify-end" : "")
                  }
                >
                  {offset === -1 ? (
                    <>
                      <ArrowLeft size={14} />
                      {t("previous")}
                    </>
                  ) : (
                    <>
                      {t("next")}
                      <ArrowRight size={14} />
                    </>
                  )}
                </span>
                <strong>{catalog[id].nav}</strong>
              </GuideLink>
            ) : null;
          })}
        </div>
      </article>
      <aside className="docs-sidebar hidden text-sm xl:block">
        <strong>{t("contents")}</strong>
        {list}
      </aside>
    </>
  );
}
