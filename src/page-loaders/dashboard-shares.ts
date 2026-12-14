import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
export const loadPage = createServerFn({ method: "GET" }).handler(async () => {
  const { getCurrentUserFromHeaders } =
    await import("@/lib/server/auth-session");
  const { hasCapability } = await import("@/lib/server/authorization");
  const { listSharesForDashboard } = await import("@/lib/server/shares");
  const { getTranslations } = await import("@/i18n/server");
  const currentUser = await getCurrentUserFromHeaders(
    new Headers(getRequestHeaders())
  );
  if (!currentUser || !hasCapability(currentUser.role, "shares.read"))
    throw notFound();
  const t = await getTranslations("dashboard");
  const common = await getTranslations("common");
  const title = `${common("labels.dashboard")} ${t("pages.shares")}`;
  return {
    metadata: { title },
    currentUser,
    shares: await listSharesForDashboard(),
  };
});
