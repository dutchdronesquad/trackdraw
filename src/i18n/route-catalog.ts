import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
export const loadRouteCatalog = createServerFn({ method: "GET" })
  .validator(z.string().max(2048))
  .handler(async ({ data: pathname }) => {
    const { getLocale } = await import("./server");
    const { pickCatalogNamespaces } = await import("./catalogs");
    const locale = await getLocale();
    const namespaces = pathname.startsWith("/studio")
      ? ([
          "common",
          "dialogs",
          "editor",
          "exportPdf",
          "inspector",
          "login",
          "setupEstimate",
          "shapes",
        ] as const)
      : pathname.startsWith("/dashboard")
        ? (["common", "dashboard", "dialogs"] as const)
        : pathname.startsWith("/share/")
          ? (["common", "dialogs", "editor", "share"] as const)
          : pathname.startsWith("/embed/")
            ? (["common", "editor", "share"] as const)
            : /^\/(login|mcp)/.test(pathname)
              ? (["common", "login"] as const)
              : pathname.startsWith("/teams/")
                ? (["common", "dialogs"] as const)
                : /^\/(privacy|terms)/.test(pathname)
                  ? (["common", "landing", "legal"] as const)
                  : (["common", "landing"] as const);
    return {
      locale,
      messages: await pickCatalogNamespaces(locale, namespaces),
    };
  });

export type RouteCatalogContext = {
  loadCatalog: (
    pathname: string
  ) => Promise<Awaited<ReturnType<typeof loadRouteCatalog>>>;
};
/** Catalogs are public immutable data; this cache belongs to one Router, never a global request cache. */
export function createRouteCatalogLoader(): RouteCatalogContext["loadCatalog"] {
  const cache = new Map<
    string,
    ReturnType<RouteCatalogContext["loadCatalog"]>
  >();
  return (pathname) => {
    const group = pathname.split("/")[1] || "landing";
    const locale =
      typeof document === "undefined"
        ? "request"
        : (document.cookie.match(/(?:^|;\s*)trackdraw-locale=([^;]*)/)?.[1] ??
          "browser");
    const key = `${group}:${locale}`;
    let pending = cache.get(key);
    if (!pending) {
      pending = loadRouteCatalog({ data: pathname });
      cache.set(key, pending);
      void pending.catch(() => {
        if (cache.get(key) === pending) cache.delete(key);
      });
    }
    return pending;
  };
}
