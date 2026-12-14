import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
import { getTranslations } from "@/i18n/server";

import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { hasCapability } from "@/lib/server/authorization";
import { loadYearInNumbers } from "@/lib/server/year-in-numbers";
async function generateMetadata() {
  const t = await getTranslations("dashboard.yearInNumbers");
  return { title: t("title"), robots: { index: false, follow: false } };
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
    const user = await getCurrentUserFromHeaders(
      new Headers(getRequestHeaders())
    );
    if (!user || !hasCapability(user.role, "admin.metrics.read"))
      throw notFound();
    // oxlint-disable-next-line react/purity -- request-time server reporting boundary
    const now = new Date();
    const { year: requestedYear } = await searchParams;
    const year =
      requestedYear === undefined
        ? now.getUTCFullYear()
        : Number(requestedYear);
    if (!Number.isInteger(year) || year < 2026 || year > now.getUTCFullYear())
      throw notFound();
    const report = await loadYearInNumbers(year, now);

    return { now, report, metadata: await generateMetadata() };
  });
