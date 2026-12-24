import { Users as UsersIcon } from "lucide-react";
import { useTranslations } from "use-intl";
import DashboardPageIntro from "@/components/dashboard/PageIntro";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
import DashboardUsersManager from "@/components/dashboard/UsersManager";

import type { loadPage } from "@/page-loaders/dashboard-users";
export default function Page({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const { users, currentUser } = data;
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  return (
    <>
      <DashboardSiteHeader
        parent={{ label: tCommon("labels.dashboard"), href: "/dashboard" }}
        title={t("pages.users")}
      />
      <div className="flex flex-1 flex-col gap-6 p-4 pt-0">
        <DashboardPageIntro
          icon={UsersIcon}
          title={t("pages.users")}
          description={t("pages.usersIntro")}
          accent="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
        />
        <DashboardUsersManager
          currentUserId={currentUser.id}
          initialUsers={users}
        />
      </div>
    </>
  );
}
