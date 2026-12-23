import { useTranslations } from "use-intl";
import { Building2 } from "lucide-react";
import DashboardPageIntro from "@/components/dashboard/PageIntro";
import TeamsManager from "@/components/dashboard/TeamsManager";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
export default function TeamsPage() {
  const t = useTranslations("dashboard.teams");
  return (
    <>
      <DashboardSiteHeader title={t("title")} />
      <div className="flex flex-1 flex-col gap-6 p-4 pt-0">
        <DashboardPageIntro
          icon={Building2}
          title={t("title")}
          description={t("intro")}
          accent="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
        />
        <TeamsManager />
      </div>
    </>
  );
}
