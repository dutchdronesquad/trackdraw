import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
export const loadPage = createServerFn({ method: "GET" }).handler(async () => {
  const { getCurrentUserFromHeaders } =
    await import("@/lib/server/auth-session");
  const { hasCapability } = await import("@/lib/server/authorization");
  const { listApiKeysForAdmin } = await import("@/lib/server/api-keys");
  const { getTranslations } = await import("@/i18n/server");
  const currentUser = await getCurrentUserFromHeaders(
    new Headers(getRequestHeaders())
  );
  if (!currentUser || !hasCapability(currentUser.role, "admin.api-keys.read"))
    throw notFound();
  const t = await getTranslations("dashboard");
  const common = await getTranslations("common");
  const title = `${common("labels.dashboard")} ${t("pages.apiKeys")}`;
  return {
    metadata: { title },
    currentUser,
    canRevoke: hasCapability(currentUser.role, "admin.api-keys.update"),
    apiKeys: await listApiKeysForAdmin(),
  };
});
