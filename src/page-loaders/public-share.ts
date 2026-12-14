import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const loadPublicShare = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(z.string().max(100000))
  .handler(async ({ data: token }) => {
    const { resolveShareView } = await import("@/lib/server/share-resolution");
    const { getTranslations } = await import("@/i18n/server");
    const { getShareTitle, getShareDescription } = await import("@/lib/share");
    const resolvedShare = await resolveShareView(token);
    const t = await getTranslations("share.metadata");
    const fallback = await getTranslations("share.fallback");
    const labels = {
      untitledTitle: fallback("untitled"),
      formatDescription: (title: string) =>
        fallback("readOnlyDescription", { title }),
    };
    const status = resolvedShare.status;
    const title =
      status === "available"
        ? getShareTitle(resolvedShare.design, labels)
        : t(status === "invalid" ? "title" : `${status}Title`);
    const description =
      status === "available"
        ? getShareDescription(resolvedShare.design, labels)
        : t(status === "invalid" ? "description" : `${status}Description`);
    return { resolvedShare, title, description };
  });
export const loadEmbed = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(z.string().max(100000))
  .handler(async ({ data: token }) => {
    const { resolveStoredShare } = await import("@/lib/server/shares");
    const result = await resolveStoredShare(token);
    // Temporary snapshots cannot be exposed via an embed loader.
    if (result.status === "available")
      return result.share.shareType === "published"
        ? { status: "available" as const, design: result.share.design }
        : { status: "temporary" as const };
    return { status: result.status };
  });
