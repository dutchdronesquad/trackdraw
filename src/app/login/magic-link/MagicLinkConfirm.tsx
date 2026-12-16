import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Link } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
import { useUrlSearchParams } from "@/hooks/use-url-location";

import { useTranslations } from "use-intl";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  MailCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  authClient,
  canAutoVerifyMagicLink,
  clearMagicLinkRequestMarker,
  type MagicLinkVerifyOptions,
} from "@/lib/auth-client";

function getVerifyOptions(
  searchParams: URLSearchParams
): MagicLinkVerifyOptions | null {
  const token = searchParams.get("token")?.trim();
  if (!token) return null;

  return {
    token,
    callbackURL: searchParams.get("callbackURL") ?? undefined,
    newUserCallbackURL: searchParams.get("newUserCallbackURL") ?? undefined,
    errorCallbackURL: searchParams.get("errorCallbackURL") ?? undefined,
  };
}

function getSafeRedirectPath(value: string | undefined) {
  if (typeof window === "undefined" || !value) {
    return "/studio";
  }

  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) {
      return "/studio";
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/studio";
  }
}

const subscribeToMount = () => () => {};

export function MagicLinkConfirm() {
  const t = useTranslations("login");
  const searchParams = useUrlSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoVerifyAttempted = useRef(false);
  const verifyOptions = useMemo(
    () => getVerifyOptions(searchParams),
    [searchParams]
  );
  const mounted = useSyncExternalStore(
    subscribeToMount,
    () => true,
    () => false
  );
  const canAutoVerify = useMemo(
    () => mounted && canAutoVerifyMagicLink(verifyOptions?.callbackURL ?? null),
    [mounted, verifyOptions?.callbackURL]
  );

  const handleContinue = useCallback(async () => {
    if (!verifyOptions || pending) return;

    setPending(true);
    setError(null);

    try {
      const response = await authClient.magicLink.verify(verifyOptions);
      if (response?.error) {
        throw new Error(
          response.error.message || response.error.code || "INVALID_TOKEN"
        );
      }

      clearMagicLinkRequestMarker();
      window.location.href = getSafeRedirectPath(verifyOptions.callbackURL);
    } catch (verifyError) {
      void verifyError;
      setError(t("magicLinkVerify.failed"));
      setPending(false);
    }
  }, [pending, t, verifyOptions]);

  useEffect(() => {
    if (!verifyOptions || !canAutoVerify || autoVerifyAttempted.current) {
      return;
    }

    autoVerifyAttempted.current = true;
    const timeout = window.setTimeout(() => {
      void handleContinue();
    }, 450);

    return () => window.clearTimeout(timeout);
  }, [canAutoVerify, handleContinue, verifyOptions]);

  const readyToVerify = Boolean(verifyOptions);
  const isVerifying = pending || canAutoVerify;
  const showContinueButton = readyToVerify && !canAutoVerify;
  const title = !readyToVerify
    ? t("magicLinkVerify.invalidTitle")
    : isVerifying
      ? t("magicLinkVerify.autoTitle")
      : t("magicLinkVerify.title");
  const description = !readyToVerify
    ? t("magicLinkVerify.invalidDescription")
    : isVerifying
      ? t("magicLinkVerify.autoDescription")
      : t("magicLinkVerify.description");
  const statusItems = [
    {
      label: t("magicLinkVerify.statusEmail"),
      state: "done",
    },
    {
      label: t("magicLinkVerify.statusVerify"),
      state: isVerifying ? "active" : "idle",
    },
    {
      label: t("magicLinkVerify.statusStudio"),
      state: "idle",
    },
  ] as const;

  return (
    <AuthShell
      backdrop="s-curve"
      homeLabel={t("goHome")}
      back={{ href: "/login", label: t("magicLinkVerify.backToLogin") }}
      labelledBy="magic-link-title"
    >
      <span
        className={
          readyToVerify
            ? "bg-muted text-foreground flex size-11 items-center justify-center rounded-xl"
            : "flex size-11 items-center justify-center rounded-xl bg-amber-500/14 text-amber-600 dark:text-amber-400"
        }
      >
        {isVerifying ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : readyToVerify ? (
          <MailCheck className="size-5" aria-hidden="true" />
        ) : (
          <AlertTriangle className="size-5" aria-hidden="true" />
        )}
      </span>
      <h1
        id="magic-link-title"
        className="mt-4 text-2xl font-semibold tracking-tight"
      >
        {title}
      </h1>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {description}
      </p>

      {readyToVerify ? (
        <ol className="mt-6 space-y-3">
          {statusItems.map((item, index) => (
            <li key={item.label} className="flex items-center gap-3">
              <span
                className={
                  item.state === "done"
                    ? "bg-brand-primary flex size-6 shrink-0 items-center justify-center rounded-full text-white"
                    : item.state === "active"
                      ? "text-brand-primary flex size-6 shrink-0 items-center justify-center"
                      : "border-border text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-full border"
                }
              >
                {item.state === "done" ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : item.state === "active" ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <span className="text-[11px] font-semibold">{index + 1}</span>
                )}
              </span>
              <span
                className={
                  item.state === "idle"
                    ? "text-muted-foreground text-sm"
                    : "text-foreground text-sm font-medium"
                }
              >
                {item.label}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-500/20 bg-rose-500/8 px-3.5 py-3 text-sm text-rose-600 dark:text-rose-300"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-7 space-y-3">
        {showContinueButton ? (
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending}
            aria-busy={pending}
            onClick={handleContinue}
          >
            <ArrowRight className="size-4" />
            {pending
              ? t("magicLinkVerify.continuing")
              : t("magicLinkVerify.continue")}
          </Button>
        ) : null}

        <Button
          type="button"
          variant={readyToVerify ? "ghost" : "default"}
          className="h-11 w-full"
          asChild
        >
          <Link to="/login" preload={false}>
            <MailCheck className="size-4" />
            {t("magicLinkVerify.requestNewLink")}
          </Link>
        </Button>
      </div>
    </AuthShell>
  );
}
