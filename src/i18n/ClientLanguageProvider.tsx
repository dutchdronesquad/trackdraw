import { useEffect, useState, useSyncExternalStore } from "react";
import { IntlProvider } from "use-intl";
import {
  defaultLocale,
  getLocaleDirectory,
  normalizeLocale,
  type SupportedLocale,
} from "@/lib/i18n/locales";
import { useLocaleStore } from "@/store/locale";
import type { MessageNamespace } from "@/i18n/catalogs";
import i18nPolicy from "@lang/i18n-policy.json";

type Messages = Record<string, unknown>;

type ClientLanguageProviderProps = {
  namespaces: readonly MessageNamespace[];
  initialMessages: Messages;
  initialLocale?: SupportedLocale;
  initialNow?: number;
  children: React.ReactNode;
};

async function loadMessages(
  locale: SupportedLocale,
  namespaces: readonly MessageNamespace[],
  initialMessages: Messages
): Promise<Messages> {
  const englishOnlyNamespaces = new Set(
    i18nPolicy.englishOnlyNamespaces as string[]
  );
  const entries = await Promise.all(
    namespaces.map(async (namespace) => {
      if (englishOnlyNamespaces.has(namespace)) {
        return [namespace, initialMessages[namespace]] as const;
      }

      const response = await fetch(
        `/locales/${getLocaleDirectory(locale)}/${namespace}.json`
      );
      if (!response.ok) {
        throw new Error(
          `Could not load ${namespace} messages for locale ${locale}.`
        );
      }
      return [namespace, (await response.json()) as unknown] as const;
    })
  );

  return Object.fromEntries(entries);
}

export default function ClientLanguageProvider({
  namespaces,
  initialMessages,
  initialLocale = defaultLocale,
  initialNow,
  children,
}: ClientLanguageProviderProps) {
  const rawLocale = useSyncExternalStore(
    useLocaleStore.subscribe,
    () => useLocaleStore.getState().locale,
    () => initialLocale
  );
  const requestedLocale = normalizeLocale(rawLocale);
  const [activeCatalog, setActiveCatalog] = useState({
    locale: initialLocale,
    messages: initialMessages,
  });
  const namespacesKey = namespaces.join(",");
  const displayCatalog =
    requestedLocale === initialLocale
      ? { locale: initialLocale, messages: initialMessages }
      : activeCatalog;
  useEffect(() => {
    let cancelled = false;
    if (requestedLocale === initialLocale) {
      return;
    }
    void loadMessages(
      requestedLocale,
      namespacesKey.split(",") as MessageNamespace[],
      initialMessages
    ).then(
      (messages) => {
        if (!cancelled) setActiveCatalog({ locale: requestedLocale, messages });
      },
      () => {
        if (!cancelled)
          setActiveCatalog({
            locale: initialLocale,
            messages: initialMessages,
          });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [namespacesKey, requestedLocale, initialLocale, initialMessages]);

  useEffect(() => {
    document.documentElement.lang = displayCatalog.locale;
  }, [displayCatalog.locale]);

  return (
    <IntlProvider
      locale={displayCatalog.locale}
      messages={displayCatalog.messages}
      now={initialNow === undefined ? undefined : new Date(initialNow)}
      timeZone="UTC"
    >
      {children}
    </IntlProvider>
  );
}
