import { createElement, useSyncExternalStore, type ReactNode } from "react";
type Navigation = {
  push?: (url: string) => unknown;
  replace?: (url: string, options?: unknown) => unknown;
  refresh?: () => unknown;
  invalidate?: () => unknown;
};
type Overrides = {
  useRouter?: () => Navigation;
  useSearchParams?: () => URLSearchParams;
  usePathname?: () => string;
  useParams?: () => Record<string, string | undefined>;
  notFound?: () => unknown;
  redirect?: (url: string) => unknown;
};
/** Component tests isolate navigation; integration tests use the real Router. */
export function createRouterDouble(overrides: Overrides = {}) {
  const history = {
    get location() {
      return { href: window.location.href, search: window.location.search };
    },
    push: (url: string) => window.history.pushState(null, "", url),
    replace: (url: string) => window.history.replaceState(null, "", url),
  };
  const useRouter = () => {
    const supplied = overrides.useRouter?.() ?? {};
    return {
      ...supplied,
      history,
      invalidate: supplied.invalidate ?? supplied.refresh ?? (() => {}),
    };
  };
  return {
    Link: ({
      href,
      to,
      preload,
      children,
      params: _params,
      search: _search,
      activeProps: _active,
      inactiveProps: _inactive,
      ...props
    }: {
      href?: string;
      to?: string;
      preload?: unknown;
      children?: ReactNode;
      params?: unknown;
      search?: unknown;
      activeProps?: unknown;
      inactiveProps?: unknown;
    }) =>
      createElement(
        "a",
        { ...props, href: href ?? to, "data-preload": String(preload) },
        children
      ),
    useRouter,
    useNavigate: () => {
      const router = useRouter();
      return (options: {
        href?: string;
        to?: string;
        replace?: boolean;
        resetScroll?: boolean;
      }) => {
        const url = options.href ?? options.to ?? "";
        return options.replace
          ? router.replace?.(url, { scroll: options.resetScroll !== false })
          : router.push?.(url);
      };
    },
    useParams: overrides.useParams ?? (() => ({})),
    useLocation: ({
      select,
    }: {
      select: (location: { pathname: string; searchStr: string }) => unknown;
    }) => {
      const liveSearch = useSyncExternalStore(
        (notify) => {
          window.addEventListener("popstate", notify);
          return () => window.removeEventListener("popstate", notify);
        },
        () => window.location.search,
        () => ""
      );
      const search = overrides.useSearchParams
        ? overrides.useSearchParams().toString()
        : liveSearch;
      return select({
        pathname:
          overrides.usePathname?.() ??
          (typeof window === "undefined" ? "/" : window.location.pathname),
        searchStr: search ? `?${search.replace(/^\?/, "")}` : "",
      });
    },
    notFound: overrides.notFound ?? (() => new Error("Not found")),
    redirect: (options: { href: string }) =>
      overrides.redirect
        ? overrides.redirect(options.href)
        : new Error(`Redirect: ${options.href}`),
  };
}
