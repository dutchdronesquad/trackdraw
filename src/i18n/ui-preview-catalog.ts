import {
  getLocaleFromBrowser,
  getLocaleDirectory,
  resolveSupportedLocale,
  LOCALE_COOKIE,
} from "@/lib/i18n/locales";
import policy from "@lang/i18n-policy.json";
import { uiPreviewNamespaces } from "@/ui-preview/namespaces";
import type { CatalogValue } from "./catalogs";

export async function loadUiPreviewCatalog(_pathname: string) {
  const cookie = document.cookie
    .split("; ")
    .find((value) => value.startsWith(`${LOCALE_COOKIE}=`))
    ?.split("=")[1];
  const locale = resolveSupportedLocale(cookie) ?? getLocaleFromBrowser();
  const messages = Object.fromEntries(
    await Promise.all(
      uiPreviewNamespaces.map(async (namespace) => {
        const response = await fetch(
          `/locales/${getLocaleDirectory(policy.englishOnlyNamespaces.includes(namespace) ? "en" : locale)}/${namespace}.json`
        );
        if (!response.ok) throw new Error("Could not load preview messages.");
        return [namespace, (await response.json()) as CatalogValue];
      })
    )
  );
  return { locale, messages };
}
