import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  redirect,
} from "@tanstack/react-router";
import ThemeBootstrap from "@/components/ThemeBootstrap";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProductAnalyticsLifecycle } from "@/components/ProductAnalyticsLifecycle";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";
import {
  SITE_TITLE,
  SITE_NAME,
  SITE_AUTHOR,
  DEFAULT_SOCIAL_IMAGE_WIDTH,
  DEFAULT_SOCIAL_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_ALT,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  DEFAULT_SOCIAL_IMAGE,
  getSiteUrl,
} from "@/lib/seo";
import type { RouteCatalogContext } from "@/i18n/route-catalog";
import ClientLanguageProvider from "@/i18n/ClientLanguageProvider";
import type { MessageNamespace } from "@/i18n/catalogs";
import "@/app/globals.css";
import NotFound from "@/app/not-found";
import { IntlProvider } from "use-intl";
import common from "@lang/en-US/common.json";
import landing from "@lang/en-US/landing.json";
import ErrorView from "@/app/error";
import { UiPreviewNotice } from "@/ui-preview/Notice";

export const Route = createRootRouteWithContext<RouteCatalogContext>()({
  beforeLoad: async ({ location, context }) => {
    if (
      import.meta.env.VITE_UI_PREVIEW === "true" &&
      /^(?:\/(?:dashboard|mcp|teams|share|embed)(?:\/|$)|\/studio\/open\/)/.test(
        location.pathname
      )
    ) {
      throw redirect({ href: "/studio" });
    }
    return {
      i18n: await context.loadCatalog(location.pathname),
      renderedAt: Date.now(),
    };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#0c0c0f" },
      { title: SITE_TITLE },
      { name: "application-name", content: SITE_NAME },
      { name: "author", content: SITE_AUTHOR.name },
      { name: "creator", content: SITE_AUTHOR.name },
      { name: "publisher", content: SITE_AUTHOR.name },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "en_US" },
      { property: "og:type", content: "website" },
      {
        property: "og:image:width",
        content: String(DEFAULT_SOCIAL_IMAGE_WIDTH),
      },
      {
        property: "og:image:height",
        content: String(DEFAULT_SOCIAL_IMAGE_HEIGHT),
      },
      { property: "og:image:alt", content: DEFAULT_OG_IMAGE_ALT },
      { name: "description", content: SITE_DESCRIPTION },
      { name: "keywords", content: SITE_KEYWORDS.join(", ") },
      {
        property: "og:image",
        content: new URL(DEFAULT_SOCIAL_IMAGE, getSiteUrl()).href,
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "icon", href: "/favicon.ico" }],
  }),
  notFoundComponent: () => (
    <IntlProvider locale="en" timeZone="UTC" messages={{ common, landing }}>
      <NotFound />
    </IntlProvider>
  ),
  errorComponent: (props) => (
    <IntlProvider locale="en" timeZone="UTC" messages={{ common }}>
      <ErrorView {...props} />
    </IntlProvider>
  ),
  shellComponent: Document,
  component: Root,
});
function Document({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      style={{ colorScheme: "light" }}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="font-sans antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
function Root() {
  const { i18n, renderedAt } = Route.useRouteContext();
  return (
    <ClientLanguageProvider
      namespaces={Object.keys(i18n.messages) as MessageNamespace[]}
      initialNow={renderedAt}
      initialLocale={i18n.locale}
      initialMessages={i18n.messages}
    >
      <ThemeBootstrap />
      {import.meta.env.VITE_UI_PREVIEW === "true" ? (
        <UiPreviewNotice />
      ) : (
        <ProductAnalyticsLifecycle />
      )}
      <MotionProvider>
        <TooltipProvider delayDuration={500}>
          <Outlet />
        </TooltipProvider>
      </MotionProvider>
      <Toaster position="bottom-right" richColors />
    </ClientLanguageProvider>
  );
}
