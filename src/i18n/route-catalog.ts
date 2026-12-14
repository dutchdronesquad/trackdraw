import { uiPreviewNamespaces } from "@/ui-preview/namespaces";
import { getRouteNamespaces } from "./route-namespaces";
import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
export const loadRouteCatalog = createServerFn({ method: "GET" })
  .validator(z.string().max(2048))
  .handler(async ({ data: pathname }) => {
    const { getLocale } = await import("./server");
    const { pickCatalogNamespaces } = await import("./catalogs");
    const locale = await getLocale();
    const namespaces =
      import.meta.env.VITE_UI_PREVIEW === "true"
        ? uiPreviewNamespaces
        : getRouteNamespaces(pathname);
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
    const group =
      import.meta.env.VITE_UI_PREVIEW === "true"
        ? "ui-preview"
        : pathname.split("/")[1] || "landing";
    const locale =
      typeof document === "undefined"
        ? "request"
        : (document.cookie.match(/(?:^|;\s*)trackdraw-locale=([^;]*)/)?.[1] ??
          "browser");
    const key = `${group}:${locale}`;
    let pending = cache.get(key);
    if (!pending) {
      pending =
        import.meta.env.VITE_UI_PREVIEW === "true" &&
        typeof document !== "undefined"
          ? import("./ui-preview-catalog").then(({ loadUiPreviewCatalog }) =>
              loadUiPreviewCatalog(pathname)
            )
          : loadRouteCatalog({ data: pathname });
      cache.set(key, pending);
      void pending.catch(() => {
        if (cache.get(key) === pending) cache.delete(key);
      });
    }
    return pending;
  };
}
