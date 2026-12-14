import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
export const loadPage = createServerFn({ method: "GET" }).handler(async () => {
  const { getCurrentUserFromHeaders } =
    await import("@/lib/server/auth-session");
  const { hasCapability } = await import("@/lib/server/authorization");
  const { listUsersForAdmin } = await import("@/lib/server/users");
  const { getTranslations } = await import("@/i18n/server");
  const currentUser = await getCurrentUserFromHeaders(
    new Headers(getRequestHeaders())
  );
  if (!currentUser || !hasCapability(currentUser.role, "admin.users.read"))
    throw notFound();
  const t = await getTranslations("dashboard");
  const common = await getTranslations("common");
  const title = `${common("labels.dashboard")} ${t("pages.users")}`;
  return { metadata: { title }, currentUser, users: await listUsersForAdmin() };
});
