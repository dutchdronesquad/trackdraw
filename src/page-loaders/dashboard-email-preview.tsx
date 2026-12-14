import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
import { getTranslations } from "@/i18n/server";

import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import {
  getEmailPreviewContent,
  emailPreviewKeys,
  emailPreviewMeta,
  type EmailPreviewKey,
} from "@/lib/server/email-preview";
import { hasCapability } from "@/lib/server/authorization";
async function generateMetadata() {
  const t = await getTranslations("dashboard");
  const tCommon = await getTranslations("common");

  return {
    title: `${tCommon("labels.dashboard")} ${t("pages.emailPreview")}`,
    robots: { index: false, follow: false },
  };
}
const previewItemMessageKeys: Record<EmailPreviewKey, string> = {
  "magic-link": "magicLink",
  "verify-email": "verifyEmail",
  "change-email": "changeEmail",
  "team-invitation": "teamInvitation",
  "team-ownership-risk": "teamOwnershipRisk",
  "team-ownership-application": "teamOwnershipApplication",
  "team-ownership-recovery": "teamOwnershipRecovery",
  "team-ownership-transferred": "teamOwnershipTransferred",
  "retention-first": "retentionFirst",
  "retention-final": "retentionFinal",
};
function parsePreviewKey(value: string | undefined): EmailPreviewKey {
  return emailPreviewKeys.includes(value as EmailPreviewKey)
    ? (value as EmailPreviewKey)
    : "magic-link";
}
export const loadPage = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(
    z.record(
      z.string(),
      z.union([z.string(), z.array(z.string()), z.undefined()])
    )
  )
  .handler(async ({ data: queryData }) => {
    const searchParams = Promise.resolve(queryData);
    const requestHeaders = new Headers(getRequestHeaders());
    const currentUser = await getCurrentUserFromHeaders(requestHeaders);

    if (!currentUser || !hasCapability(currentUser.role, "audit.read")) {
      throw notFound();
    }

    const resolvedSearchParams = searchParams ? await searchParams : undefined;
    const activeKey = parsePreviewKey(
      Array.isArray(resolvedSearchParams?.template)
        ? resolvedSearchParams.template[0]
        : resolvedSearchParams?.template
    );
    const content = getEmailPreviewContent(activeKey);
    const fromAddress =
      process.env.PLUNK_FROM_EMAIL ?? "noreply@emails.trackdraw.app";

    const tEmail = await getTranslations("dashboard.emailPreview");
    const templates = emailPreviewKeys.map((key) => ({
      key,
      label: tEmail(`items.${previewItemMessageKeys[key]}.label`),
      description: tEmail(`items.${previewItemMessageKeys[key]}.description`),
      subject: getEmailPreviewContent(key).subject,
      flow: emailPreviewMeta[key].flow,
    }));

    const recipient = emailPreviewMeta[activeKey].recipient;

    return {
      activeKey,
      content,
      fromAddress,
      templates,
      recipient,
      metadata: await generateMetadata(),
    };
  });
