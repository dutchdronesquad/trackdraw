import "@tanstack/react-start/server-only";
import { getRequestHeader, getCookie } from "@tanstack/react-start/server";
import { createTranslator } from "use-intl/core";
import {
  getLocaleFromAcceptLanguage,
  resolveSupportedLocale,
  LOCALE_COOKIE,
} from "@/lib/i18n/locales";
import { pickCatalogNamespaces, type MessageNamespace } from "./catalogs";
export async function getLocale() {
  return (
    resolveSupportedLocale(getCookie(LOCALE_COOKIE)) ??
    getLocaleFromAcceptLanguage(getRequestHeader("accept-language") ?? null)
  );
}
export async function getTranslations(
  namespaceOrOptions?: string | { namespace?: string; locale?: string }
) {
  const namespace =
    typeof namespaceOrOptions === "string"
      ? namespaceOrOptions
      : namespaceOrOptions?.namespace;
  const locale =
    resolveSupportedLocale(
      typeof namespaceOrOptions === "object"
        ? namespaceOrOptions.locale
        : undefined
    ) ?? (await getLocale());
  const messages = await pickCatalogNamespaces(
    locale,
    namespace ? [namespace.split(".")[0] as MessageNamespace] : ["common"]
  );
  return createTranslator({ locale, messages, namespace });
}
