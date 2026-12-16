import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "use-intl";
import { Fingerprint, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { getMcpLoginContinuation } from "@/lib/mcp/login-continuation";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  authClient,
  isDevAuthShimEnabled,
  markMagicLinkRequested,
} from "@/lib/auth-client";

const subscribeToPlatformCapabilities = () => () => {};

function getPasskeySupport() {
  return typeof PublicKeyCredential !== "undefined";
}

function getLoginCallbackURL() {
  if (typeof window === "undefined") {
    return "/studio";
  }

  const oauthContinuation = getMcpLoginContinuation(window.location.search);
  if (oauthContinuation) return oauthContinuation;

  const callbackURL = new URLSearchParams(window.location.search).get(
    "callbackURL"
  );
  if (!callbackURL) {
    return "/studio";
  }

  try {
    const parsedUrl = new URL(callbackURL, window.location.origin);
    if (parsedUrl.origin !== window.location.origin) {
      return "/studio";
    }

    return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
  } catch {
    return "/studio";
  }
}

export default function LoginPage() {
  const t = useTranslations("login");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [pending, setPending] = useState(false);
  const [passkeyPending, setPasskeyPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const passkeySupported = useSyncExternalStore(
    subscribeToPlatformCapabilities,
    getPasskeySupport,
    () => null
  );

  useEffect(() => {
    if (passkeySupported) {
      void authClient.preloadPasskeyAutoFill().catch(() => {});
    }
  }, [passkeySupported]);

  const handleMagicLinkSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setEmailSent(false);

    try {
      const callbackURL = getLoginCallbackURL();
      await authClient.signIn.magicLink({
        email,
        callbackURL,
        newUserCallbackURL: callbackURL,
      });

      markMagicLinkRequested(callbackURL);
      toast.success(t("signIn.checkEmail"));
      setEmailSent(true);
    } catch (authError) {
      setError(
        authError instanceof Error ? authError.message : "Failed to sign in"
      );
    } finally {
      setPending(false);
    }
  };

  const handlePasskeySignIn = async () => {
    setPasskeyPending(true);
    setError(null);
    setEmailSent(false);

    try {
      const response = await authClient.signIn.passkey();
      if (response?.error) {
        const rawMessage =
          typeof response.error.message === "string"
            ? response.error.message
            : "";
        const normalizedMessage = rawMessage.toLowerCase();

        if (normalizedMessage.includes("passkey not found")) {
          throw new Error(t("signIn.passkeyNotFound"));
        }

        throw new Error(rawMessage || "Failed to sign in.");
      }
      window.location.href = getLoginCallbackURL();
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : t("signIn.passkeyFailed")
      );
    } finally {
      setPasskeyPending(false);
    }
  };

  return (
    <AuthShell
      backdrop="field-outdoor"
      homeLabel={t("goHome")}
      back={{ href: "/studio", label: t("backToStudio") }}
      labelledBy="sign-in-title"
    >
      {emailSent ? (
        <div role="status">
          <span className="bg-muted text-foreground flex size-11 items-center justify-center rounded-xl">
            <MailCheck className="size-5" aria-hidden="true" />
          </span>
          <h1
            id="sign-in-title"
            className="mt-4 text-2xl font-semibold tracking-tight"
          >
            {t("signIn.checkInboxTitle")}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            {t("signIn.checkInboxBody", { email })}
          </p>
          <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
            {t("signIn.howItWorksBody")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-6 h-11 w-full"
            onClick={() => {
              setEmailSent(false);
              setError(null);
            }}
          >
            {t("signIn.useDifferentEmail")}
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <h1
              id="sign-in-title"
              className="text-2xl font-semibold tracking-tight"
            >
              {t("signIn.title")}
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {t("signIn.description")}
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/20 bg-rose-500/8 px-3.5 py-3 text-sm text-rose-600 dark:text-rose-300"
            >
              {error}
            </div>
          ) : null}

          <form className="mt-6 space-y-4" onSubmit={handleMagicLinkSignIn}>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              disabled={
                passkeyPending ||
                pending ||
                passkeySupported !== true ||
                isDevAuthShimEnabled()
              }
              aria-busy={passkeyPending}
              onClick={handlePasskeySignIn}
            >
              <Fingerprint className="mr-2 size-4" />
              {passkeyPending
                ? t("signIn.openingPasskey")
                : t("signIn.signInPasskey")}
            </Button>

            <div className="flex items-center gap-3">
              <div className="bg-border h-px flex-1" />
              <span className="text-muted-foreground text-xs font-medium uppercase">
                {t("signIn.or")}
              </span>
              <div className="bg-border h-px flex-1" />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium">
                {t("signIn.emailLabel")}
              </label>
              <Input
                id="email"
                type="email"
                autoComplete="email webauthn"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError(false);
                }}
                onBlur={(event) =>
                  setEmailError(
                    event.target.value.length > 0 &&
                      !event.target.validity.valid
                  )
                }
                aria-invalid={emailError || undefined}
                className="dark:bg-background/80 h-11 rounded-xl px-3.5"
                placeholder={t("signIn.emailPlaceholder")}
              />
            </div>

            <Button
              type="submit"
              className="h-11 w-full"
              disabled={pending || passkeyPending}
              aria-busy={pending}
            >
              {pending ? t("signIn.sendingLink") : t("signIn.sendLink")}
            </Button>

            {passkeySupported === false ? (
              <p className="text-muted-foreground text-xs leading-relaxed">
                {t("signIn.noPasskeySupport")}
              </p>
            ) : null}
          </form>
        </>
      )}
    </AuthShell>
  );
}
