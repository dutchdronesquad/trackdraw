import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslations } from "use-intl";
import {
  Box,
  ChevronDown,
  ContactRound,
  LockKeyhole,
  Network,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";

type ConsentRequest = {
  query: string;
  clientId: string;
  clientName: string;
  callbackHost: string;
  account: string;
  offlineAccess: boolean;
  teamAccess?: boolean;
  projectReadAccess?: boolean;
  projectCreateAccess?: boolean;
  projectUpdateAccess?: boolean;
};

export function McpConsent({ request }: { request: ConsentRequest }) {
  const t = useTranslations("login.mcp");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function decide(accept: boolean) {
    if (pending) return;
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/auth/oauth2/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accept, oauth_query: request.query }),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        !result ||
        typeof result !== "object" ||
        !("url" in result) ||
        typeof result.url !== "string"
      )
        throw new Error();
      window.location.assign(result.url);
    } catch {
      setPending(false);
      setError(true);
    }
  }

  return (
    <AuthShell
      backdrop="field-ladder"
      homeLabel={t("brand")}
      back={{ href: "/studio", label: t("backToStudio") }}
      width="wide"
      labelledBy="consent-title"
    >
      <h1 id="consent-title" className="text-2xl font-semibold tracking-tight">
        {t("title")}
      </h1>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {t("introduction", { app: request.clientName })}
      </p>
      <div className="mt-6 flex items-center gap-4 pb-6">
        <span className="bg-brand-primary/8 text-foreground flex size-12 shrink-0 items-center justify-center rounded-xl">
          <Box className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2
            id="requesting-app"
            className="text-xl font-semibold tracking-tight break-words"
          >
            {request.clientName}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm leading-5">
            {t("requestBody")}
          </p>
        </div>
      </div>
      <div className="border-border/60 flex items-center gap-4 border-y py-5">
        <span className="bg-muted/60 text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
          <UserRound className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 text-sm sm:text-base">
          <p className="text-muted-foreground">{t("signedInAs")}</p>
          <p className="mt-0.5 font-medium break-all">{request.account}</p>
        </div>
      </div>
      <ul className="space-y-5 py-6">
        {[
          {
            icon: ContactRound,
            title: "accountIdTitle",
            body: "accountIdBody",
          },
          {
            icon: UserRound,
            title: "displayNameTitle",
            body: "displayNameBody",
          },
          {
            icon: Network,
            title: "capabilitiesTitle",
            body: "capabilitiesBody",
          },
        ].map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex items-start gap-4">
            <span className="bg-brand-primary/5 text-brand-primary flex size-9 shrink-0 items-center justify-center rounded-full sm:size-12">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 text-sm sm:text-base">
              <p className="font-medium">{t(title)}</p>
              <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                {t(body)}
              </p>
            </div>
          </li>
        ))}
        {request.teamAccess && (
          <li className="border-border/60 border-t pt-5 text-sm sm:text-base">
            <p className="font-medium">{t("teamPermissionTitle")}</p>
            <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
              {t("teamPermission")}
            </p>
          </li>
        )}
        {request.projectReadAccess && (
          <li className="border-border/60 flex items-start gap-4 border-t pt-5">
            <span className="bg-brand-primary/5 text-brand-primary flex size-9 shrink-0 items-center justify-center rounded-full sm:size-12">
              <ContactRound className="size-5" aria-hidden="true" />
            </span>
            <div className="text-sm sm:text-base">
              <p className="font-medium">{t("projectPermissionTitle")}</p>
              <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                {t("projectPermission")}
              </p>
            </div>
          </li>
        )}
        {request.projectCreateAccess && (
          <li className="border-border/60 flex items-start gap-4 border-t pt-5">
            <span className="bg-brand-primary/5 text-brand-primary flex size-9 shrink-0 items-center justify-center rounded-full sm:size-12">
              <Box className="size-5" aria-hidden="true" />
            </span>
            <div className="text-sm sm:text-base">
              <p className="font-medium">{t("createPermissionTitle")}</p>
              <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                {t("createPermission")}
              </p>
              <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                {t(
                  request.projectUpdateAccess
                    ? "editBoundary"
                    : "createBoundary"
                )}
              </p>
            </div>
          </li>
        )}
        {request.projectUpdateAccess && (
          <li className="border-border/60 flex items-start gap-4 border-t pt-5">
            <ShieldCheck
              className="text-brand-primary size-5 shrink-0"
              aria-hidden="true"
            />
            <div className="text-sm sm:text-base">
              <p className="font-medium">{t("editPermissionTitle")}</p>
              <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                {t("editPermission")}
              </p>
              {!request.projectCreateAccess && (
                <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                  {t("editBoundary")}
                </p>
              )}
            </div>
          </li>
        )}
        {request.offlineAccess && (
          <li className="border-border/60 flex items-start gap-4 border-t pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center sm:size-12">
              <LockKeyhole className="size-5" aria-hidden="true" />
            </span>
            <div className="text-sm sm:text-base">
              <p className="font-medium">{t("offlineTitle")}</p>
              <p className="text-muted-foreground mt-1 leading-5 sm:leading-6">
                {t("offlinePermission")}
              </p>
            </div>
          </li>
        )}
      </ul>
      <p className="text-muted-foreground pb-5 text-xs leading-5">
        {t(
          request.projectUpdateAccess
            ? "editBoundary"
            : request.projectCreateAccess
              ? "createBoundary"
              : request.projectReadAccess
                ? "noWriteAccess"
                : "noProjectAccess"
        )}
      </p>
      <details className="group border-border/60 border-t py-4 text-sm">
        <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center gap-3 rounded-sm transition-colors">
          <ChevronDown
            className="size-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
          {t("connectionDetails")}
        </summary>
        <div className="text-muted-foreground space-y-2 pt-3 pl-7 text-xs leading-5 break-all">
          <p>{t("callback", { host: request.callbackHost })}</p>
          <p>{t("clientId", { id: request.clientId })}</p>
        </div>
      </details>
      <p className="text-muted-foreground text-xs leading-5">{t("trust")}</p>
      {error && (
        <p role="alert" className="text-destructive mt-4 text-sm">
          {t("failed")}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to="/mcp/connections"
          preload={false}
          className="text-muted-foreground hover:text-foreground order-last text-xs underline underline-offset-4 sm:order-first"
        >
          {t("manage")}
        </Link>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            className="min-h-11"
            variant="ghost"
            disabled={pending}
            onClick={() => void decide(false)}
          >
            {t("deny")}
          </Button>
          <Button
            className="min-h-11"
            disabled={pending}
            aria-busy={pending}
            onClick={() => void decide(true)}
          >
            {pending ? t("connecting") : t("allow")}
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
