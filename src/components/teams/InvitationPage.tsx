import type { RegisteredRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslations } from "use-intl";
import { Users } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, buttonVariants } from "@/components/ui/button";
import type { TeamInvitation, TeamErrorCode } from "@/lib/teams";
import { teamRequest, TeamRequestError } from "./team-client";
import { Invitations } from "./Invitations";
function InvitationForAccount({ id }: { id: string }) {
  const t = useTranslations("dialogs.teams");
  const [item, setItem] = useState<TeamInvitation | null>(null),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState<TeamErrorCode | null>(null),
    [busy, setBusy] = useState(false),
    [joined, setJoined] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void teamRequest<{ invitation: TeamInvitation }>({ invitationId: id })
      .then((data) => {
        if (cancelled) return;
        setItem(data.invitation);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof TeamRequestError ? e.code : "failed");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);
  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await teamRequest({ command: { action: "accept", invitationId: id } });
      setJoined(true);
    } catch (e) {
      setError(e instanceof TeamRequestError ? e.code : "failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {error && (
        <p className="text-destructive mt-5 text-sm" role="alert">
          {t(`errors.${error}`)}
        </p>
      )}
      {!loaded ? (
        <p className="mt-6 text-sm">{t("loading")}</p>
      ) : joined ? (
        <p className="mt-6 text-sm" role="status">
          {t("joined")}
        </p>
      ) : item ? (
        <Invitations
          items={[item]}
          busy={busy}
          onAccept={() => void accept()}
        />
      ) : (
        !error && (
          <p className="text-muted-foreground mt-6 text-sm">
            {t("invitationUnavailable")}
          </p>
        )
      )}
    </>
  );
}
export function InvitationPage({ invitationId }: { invitationId: string }) {
  const t = useTranslations("dialogs.teams"),
    { data, isPending } = authClient.useSession();
  const callbackURL = `/teams/invitation/${encodeURIComponent(invitationId)}`;
  return (
    <AuthShell
      backdrop="loop"
      homeLabel={t("goHome")}
      back={{
        href: "/studio?dialog=account&section=teams",
        label: t("back"),
      }}
      labelledBy="invitation-title"
    >
      <span className="flex size-11 items-center justify-center rounded-xl bg-violet-600 text-white">
        <Users className="size-5" aria-hidden="true" />
      </span>
      <h1
        id="invitation-title"
        className="mt-4 text-2xl font-semibold tracking-tight"
      >
        {t("invitationTitle")}
      </h1>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {t("invitationHelp")}
      </p>
      {isPending ? (
        <p className="mt-6">{t("loading")}</p>
      ) : data?.user ? (
        <>
          <div className="border-border mt-5 flex items-center gap-3 rounded-xl border px-3 py-2.5">
            <p className="min-w-0 flex-1 text-sm font-medium break-all">
              {data.user.email}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void authClient.signOut({
                  fetchOptions: {
                    onSuccess: () =>
                      window.location.assign(
                        `/login?${new URLSearchParams({ callbackURL })}`
                      ),
                  },
                })
              }
            >
              {t("switchAccount")}
            </Button>
          </div>
          <InvitationForAccount key={data.user.id} id={invitationId} />
        </>
      ) : (
        <Link<RegisteredRouter, string, string>
          href={`/login?${new URLSearchParams({ callbackURL })}`}
          preload={false}
          className={buttonVariants({ className: "mt-6 h-11 w-full" })}
        >
          {t("signIn")}
        </Link>
      )}
    </AuthShell>
  );
}
