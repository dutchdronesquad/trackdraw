import { createRouter } from "@tanstack/react-router";
import { parseUrlSearch, stringifyUrlSearch } from "./lib/url-search";
import { createRouteCatalogLoader } from "./i18n/route-catalog";
import { routeTree } from "./routeTree.gen";
export function getRouter() {
  return createRouter({
    routeTree,
    context: { loadCatalog: createRouteCatalogLoader() },
    parseSearch: parseUrlSearch,
    stringifySearch: stringifyUrlSearch,
    scrollRestoration: true,
    defaultPreload: false,
    defaultStaleTime: 0,
  });
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
