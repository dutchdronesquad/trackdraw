import type { loadPage } from "@/page-loaders/dashboard-email-preview";
import { useTranslations } from "use-intl";
import EmailPreviewWorkspace from "@/components/dashboard/EmailPreviewWorkspace";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
export default function DashboardEmailPreviewPage({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const { activeKey, content, fromAddress, templates, recipient } = data;
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  return (
    <>
      <DashboardSiteHeader
        parent={{
          label: tCommon("labels.dashboard"),
          href: "/dashboard",
        }}
        title={t("pages.emailPreview")}
      />
      <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <EmailPreviewWorkspace
          templates={templates}
          activeKey={activeKey}
          fromAddress={fromAddress}
          recipient={recipient}
          htmlBody={content.htmlBody}
          textBody={content.textBody}
        />
      </div>
    </>
  );
}
