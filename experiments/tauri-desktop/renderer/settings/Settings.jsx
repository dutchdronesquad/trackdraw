import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  CircleUserRound,
  ShieldCheck,
  Eye,
  Plug,
  UsersRound,
} from "lucide-react";
import AccountDialog from "@/components/dialogs/AccountDialog";
import { Button } from "@/components/ui/button";
import { setDesktopSettingsUser } from "../shims/auth.mjs";
import { settingsJson } from "./transport.mjs";
import { SettingsPrivacy } from "./SettingsPrivacy.jsx";
const tabs = [
  ["profile", CircleUserRound],
  ["security", ShieldCheck],
  ["privacy", Eye],
  ["connectedApps", Plug],
  ["teams", UsersRound],
];
function primary(view) {
  return view === "danger"
    ? "profile"
    : view === "apiKeys"
      ? "connectedApps"
      : view;
}
export function Settings() {
  const t = useTranslations("editor.desktopWorkspace.settings");
  const [view, setView] = useState(
    new URLSearchParams(location.search).get("settings") || "profile"
  );
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [reauth, setReauth] = useState(false);
  const [retry, setRetry] = useState(0);
  const body = useRef(null);
  const header = useRef(null);
  const active = primary(view);
  const connected = session?.status === "connected";
  useEffect(() => {
    let active = true;
    window.trackdrawDesktop
      .account()
      .then(async (next) => {
        if (!active) return;
        setSession(next);
        if (next.status === "connected" && next.account.settingsAccess) {
          const data = await settingsJson("/api/account/session");
          if (active) {
            setUser(data.user);
            setDesktopSettingsUser(data.user);
            setReauth(false);
          }
        } else if (active) {
          setUser(null);
          setDesktopSettingsUser(null);
        }
      })
      .catch((reason) => {
        if (active) setError(String(reason));
      })
      .finally(() => {
        if (active) setPending(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  useEffect(() => {
    let stopped = false;
    let unlisten;
    window.trackdrawDesktop
      .onSettingsTab((next) => setView(next))
      .then((fn) => {
        if (stopped) fn();
        else unlisten = fn;
      });
    const needsAuth = () => setReauth(true);
    const refresh = () => {
      setPending(true);
      setError("");
      setRetry((n) => n + 1);
    };
    window.addEventListener("desktop:settings-reauth", needsAuth);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      stopped = true;
      unlisten?.();
      window.removeEventListener("desktop:settings-reauth", needsAuth);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);
  useEffect(() => {
    if (!body.current) return;
    let last = 0;
    const observer = new ResizeObserver(() => {
      const height = Math.min(
        850,
        Math.max(
          360,
          Math.ceil(
            body.current.scrollHeight + header.current.offsetHeight + 48
          )
        )
      );
      if (last !== height) {
        last = height;
        window.trackdrawDesktop.resizeSettings(height).catch(() => {});
      }
    });
    observer.observe(body.current);
    return () => observer.disconnect();
  }, [active, pending, user, session]);
  async function connect() {
    setPending(true);
    setError("");
    try {
      setSession(await window.trackdrawDesktop.signInSettings());
      setReauth(false);
      setRetry((n) => n + 1);
    } catch (reason) {
      setError(String(reason));
      setPending(false);
    }
  }
  return (
    <main
      className="desktop-settings"
      data-platform={window.trackdrawDesktop.platform}
    >
      <header ref={header}>
        <div className="settings-window-title" data-tauri-drag-region>
          {t(active)}
        </div>
        <div
          role="tablist"
          aria-label={t("title")}
          className="settings-toolbar"
        >
          {tabs.map(([id, Icon], index) => (
            <button
              key={id}
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={active === id}
              aria-controls="settings-panel"
              tabIndex={active === id ? 0 : -1}
              onClick={() => setView(id)}
              onKeyDown={(event) => {
                if (
                  !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                    event.key
                  )
                )
                  return;
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? tabs.length - 1
                      : (index +
                          (event.key === "ArrowRight" ? 1 : -1) +
                          tabs.length) %
                        tabs.length;
                setView(tabs[next][0]);
                document
                  .getElementById(`settings-tab-${tabs[next][0]}`)
                  ?.focus();
              }}
            >
              <Icon size={18} aria-hidden="true" />
              {t(id)}
            </button>
          ))}
        </div>
      </header>
      <div className="desktop-settings-body">
        <div
          ref={body}
          role="tabpanel"
          id="settings-panel"
          aria-labelledby={`settings-tab-${active}`}
          tabIndex={0}
        >
          {pending ? (
            <p role="status">{t("loading")}</p>
          ) : !connected ||
            !session.account.settingsAccess ||
            !user ||
            reauth ? (
            <section className="settings-connection-state">
              {session?.account && (
                <div className="desktop-settings-group">
                  <strong>{session.account.name}</strong>
                  <p>{session.account.email}</p>
                </div>
              )}
              <p>
                {t(
                  session?.status === "offline"
                    ? "offline"
                    : reauth
                      ? "reauth"
                      : session?.account && !session.account.settingsAccess
                        ? "permission"
                        : "signedOut"
                )}
              </p>
              <Button
                onClick={
                  session?.status === "offline"
                    ? () => {
                        setPending(true);
                        setRetry((n) => n + 1);
                      }
                    : connect
                }
              >
                {t(session?.status === "offline" ? "retry" : "connect")}
              </Button>
            </section>
          ) : active === "privacy" ? (
            <SettingsPrivacy />
          ) : active === "teams" ? (
            <TeamsSummary />
          ) : (
            <AccountDialog
              open
              embedded
              view={view}
              onViewChange={setView}
              onOpenChange={(next) => {
                if (!next) window.trackdrawDesktop.closeSettings();
              }}
            />
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {t("error")}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
function TeamsSummary() {
  const t = useTranslations("editor.desktopWorkspace.settings");
  const [teams, setTeams] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    settingsJson("/api/teams")
      .then((data) => {
        if (active) setTeams(data.teams ?? []);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <section className="desktop-settings-group">
      {error ? (
        <p role="alert">{t("error")}</p>
      ) : teams === null ? (
        <p role="status">{t("loading")}</p>
      ) : teams.length ? (
        teams.map((team) => (
          <div className="desktop-settings-row" key={team.id}>
            <strong>{team.name}</strong>
            <span>{team.role}</span>
          </div>
        ))
      ) : (
        <p>{t("noTeams")}</p>
      )}
    </section>
  );
}
