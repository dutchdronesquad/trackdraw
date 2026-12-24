import type { loadPage } from "@/page-loaders/dashboard-index";
import { useTranslations, useLocale } from "use-intl";
import { Link } from "@tanstack/react-router";

import {
  ArrowRight,
  Eye,
  EyeOff,
  FolderOpen,
  KeyRound,
  Link2,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Reveal, RevealListItem } from "@/components/motion/Reveal";
import DailyCockpit from "@/components/dashboard/DailyCockpit";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";

import { type AuditEvent } from "@/lib/server/audit";
import { type RecentUser } from "@/lib/server/metrics";

function formatRelativeTime(
  dateStr: string,
  t: (key: string, values: Record<string, number>) => string,
  currentTime: number
): string {
  const diff = currentTime - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return t("relativeTime.minutes", { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t("relativeTime.hours", { count: hrs });
  const days = Math.floor(hrs / 24);
  return t("relativeTime.days", { count: days });
}
function actorLabel(actor: AuditEvent["actor"], systemLabel: string): string {
  if (actor?.name) return actor.name;
  if (actor?.email) return actor.email;
  return systemLabel;
}
type EventConfig = { icon: LucideIcon; labelKey: string; tone: string };
const EVENT_CONFIG: Record<string, EventConfig> = {
  "account.role.changed": {
    icon: ShieldCheck,
    labelKey: "accountRoleChanged",
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  },
  "api_key.created": {
    icon: KeyRound,
    labelKey: "apiKeyCreated",
    tone: "bg-amber-500/10 text-amber-800 dark:text-amber-400",
  },
  "api_key.revoked": {
    icon: KeyRound,
    labelKey: "apiKeyRevoked",
    tone: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
  },
  "gallery.entry.featured": {
    icon: Sparkles,
    labelKey: "galleryEntryFeatured",
    tone: "bg-amber-500/10 text-amber-800 dark:text-amber-400",
  },
  "gallery.entry.unfeatured": {
    icon: Sparkles,
    labelKey: "galleryEntryUnfeatured",
    tone: "bg-muted text-muted-foreground",
  },
  "gallery.entry.hidden": {
    icon: EyeOff,
    labelKey: "galleryEntryHidden",
    tone: "bg-muted text-muted-foreground",
  },
  "gallery.entry.restored": {
    icon: Eye,
    labelKey: "galleryEntryRestored",
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  "gallery.entry.deleted": {
    icon: Trash2,
    labelKey: "galleryEntryDeleted",
    tone: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
  },
};
const DEFAULT_EVENT_CONFIG: EventConfig = {
  icon: TrendingUp,
  labelKey: "",
  tone: "bg-muted text-muted-foreground",
};
function eventConfig(eventType: string): EventConfig {
  return EVENT_CONFIG[eventType] ?? DEFAULT_EVENT_CONFIG;
}
function humanEventLabel(
  eventType: string,
  t: (key: string) => string
): string {
  const cfg = EVENT_CONFIG[eventType];
  if (cfg) return t(`events.${cfg.labelKey}`);
  return eventType.replace(/[._]/g, " ");
}
function createDayLabel(
  locale: string,
  labels: { today: string; yesterday: string },
  now: number
) {
  const timeZone = "Europe/Amsterdam";
  const dayFormatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const keyFormatter = new Intl.DateTimeFormat("en-CA", { timeZone });
  const todayKey = keyFormatter.format(new Date(now));
  const yesterdayKey = keyFormatter.format(new Date(now - 86_400_000));
  return (value: string) => {
    const key = keyFormatter.format(new Date(value));
    if (key === todayKey) return labels.today;
    if (key === yesterdayKey) return labels.yesterday;
    return dayFormatter.format(new Date(value));
  };
}
function RecentChanges({
  events,
  users,
  t,
  dayLabel,
  currentTime,
}: {
  events: AuditEvent[];
  users: RecentUser[];
  t: (key: string, values?: Record<string, unknown>) => string;
  dayLabel: (value: string) => string;
  currentTime: number;
}) {
  const changes = [
    ...events.map((event) => ({
      kind: "audit" as const,
      id: event.id,
      createdAt: event.createdAt,
      event,
    })),
    ...users.map((user) => ({
      kind: "signup" as const,
      id: user.id,
      createdAt: user.createdAt,
      user,
    })),
  ]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 8);

  if (changes.length === 0) {
    return (
      <p className="text-muted-foreground py-6 text-center text-sm">
        {t("empty.recentActivity")}
      </p>
    );
  }

  const renderChange = (change: (typeof changes)[number], index: number) => {
    if (change.kind === "signup") {
      const displayName =
        change.user.name?.trim() ||
        change.user.email?.trim() ||
        t("fallback.unknownUser");
      return (
        <RevealListItem
          key={`signup-${change.id}`}
          className="flex min-h-14 items-center gap-3 px-4 py-2.5"
          delay={index * 0.03}
        >
          <span className="bg-muted text-muted-foreground inline-flex size-8 shrink-0 items-center justify-center rounded-lg">
            <UserPlus className="size-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
            <p className="truncate text-sm font-medium">{displayName}</p>
            <p className="text-muted-foreground truncate text-sm">
              {t("events.signedUp")}
            </p>
          </div>
          <time className="text-muted-foreground shrink-0 text-xs tabular-nums">
            {formatRelativeTime(change.createdAt, t, currentTime)}
          </time>
        </RevealListItem>
      );
    }

    const cfg = eventConfig(change.event.eventType);
    const Icon = cfg.icon;
    return (
      <RevealListItem
        key={`audit-${change.id}`}
        className="flex min-h-14 items-center gap-3 px-4 py-2.5"
        delay={index * 0.03}
      >
        <span
          className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${cfg.tone}`}
        >
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
          <p className="truncate text-sm font-medium">
            {actorLabel(change.event.actor, t("events.system"))}
          </p>
          <p className="text-muted-foreground truncate text-sm">
            {humanEventLabel(change.event.eventType, t)}
          </p>
        </div>
        <time className="text-muted-foreground shrink-0 text-xs tabular-nums">
          {formatRelativeTime(change.createdAt, t, currentTime)}
        </time>
      </RevealListItem>
    );
  };

  return (
    <ul className="divide-y">
      {changes.map((change, index) => {
        const label = dayLabel(change.createdAt);
        const header =
          index === 0 || dayLabel(changes[index - 1].createdAt) !== label ? (
            <li
              key={`day-${label}`}
              className="bg-muted text-muted-foreground px-4 py-1.5 text-xs font-medium"
            >
              {label}
            </li>
          ) : null;
        return [header, renderChange(change, index)];
      })}
    </ul>
  );
}
export default function DashboardPage({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const {
    generatedAt,
    canReadAudit,
    canReadUsers,
    canReadMetrics,
    overviewStats,
    recentAuditEvents,
    cockpit,
    updatedAt,
  } = data;
  const t = useTranslations("dashboard.overview");
  const tPages = useTranslations("dashboard.pages");
  const locale = useLocale();
  const number = new Intl.NumberFormat(locale);
  const dayLabel = createDayLabel(
    locale,
    {
      today: t("days.today"),
      yesterday: t("days.yesterday"),
    },
    generatedAt
  );
  return (
    <>
      <DashboardSiteHeader title={tPages("overview")} />
      <main className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-1 flex-col gap-6 p-4 pt-0">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {tPages("overview")}
            </h1>
            <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
              {t("description")}
            </p>
          </div>
          {updatedAt ? (
            <p className="text-muted-foreground text-xs sm:text-sm">
              {t("updatedAt", { time: updatedAt })}
            </p>
          ) : null}
        </header>

        {canReadMetrics ? <DailyCockpit data={cockpit} /> : null}

        <section aria-labelledby="platform-snapshot">
          <h2 id="platform-snapshot" className="sr-only">
            {t("sections.platformSnapshot")}
          </h2>
          <dl className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {[
              {
                key: "totalUsers",
                icon: Users,
                value: overviewStats.totalUsers,
              },
              {
                key: "activeProjects",
                icon: FolderOpen,
                value: overviewStats.activeProjects,
              },
              {
                key: "activeShares",
                icon: Link2,
                value: overviewStats.activeShares,
              },
            ].map(({ key, icon: Icon, value }) => (
              <div key={key} className="flex items-center gap-2">
                <Icon className="size-4" aria-hidden="true" />
                <dd className="text-foreground font-semibold tabular-nums">
                  {number.format(value)}
                </dd>
                <dt>{t(`kpi.${key}.label`)}</dt>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid items-start gap-4">
          <Reveal className="bg-card min-w-0 overflow-hidden rounded-lg border">
            <div className="flex items-center justify-between gap-4 border-b px-4 py-3">
              <h2 className="text-sm font-semibold">
                {t("sections.recentChanges")}
              </h2>
              {canReadAudit ? (
                <Link
                  to="/dashboard/audit"
                  preload={false}
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  {t("actions.viewAll")}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
            <RecentChanges
              currentTime={generatedAt}
              events={recentAuditEvents}
              users={canReadUsers ? overviewStats.recentUsers : []}
              t={t as (key: string, values?: Record<string, unknown>) => string}
              dayLabel={dayLabel}
            />
          </Reveal>
        </div>
      </main>
    </>
  );
}
