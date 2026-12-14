import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound, redirect } from "@tanstack/react-router";
export const loadDashboard = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getCurrentUserFromHeaders } =
      await import("@/lib/server/auth-session");
    const { canAccessDashboard, getVisibleDashboardModules, hasCapability } =
      await import("@/lib/server/authorization");
    const { countActiveApiKeysForAdmin } =
      await import("@/lib/server/api-keys");
    const { countActiveSharesForAdmin } = await import("@/lib/server/shares");
    const { countTeamsForAdmin } = await import("@/lib/server/admin-teams");
    const { countUsersForAdmin } = await import("@/lib/server/users");
    const { getTranslations } = await import("@/i18n/server");
    const user = await getCurrentUserFromHeaders(
      new Headers(getRequestHeaders())
    );
    if (!user) throw redirect({ href: "/login" });
    if (!canAccessDashboard(user.role)) throw notFound();
    const t = await getTranslations("dashboard.layout");
    const visibleModules = getVisibleDashboardModules(user.role);
    const [totalUsers, activeApiKeys, activeShares, totalTeams] =
      await Promise.all([
        hasCapability(user.role, "admin.users.read")
          ? countUsersForAdmin()
          : null,
        visibleModules.includes("api-keys")
          ? countActiveApiKeysForAdmin()
          : null,
        visibleModules.includes("shares") ? countActiveSharesForAdmin() : null,
        user.role === "admin" ? countTeamsForAdmin() : null,
      ]);
    return {
      currentUser: {
        name: user.name?.trim() || user.email?.trim() || t("fallbackUserName"),
        email: user.email?.trim() || "dashboard@trackdraw.local",
        role: user.role,
      },
      visibleModules,
      itemBadges: {
        ...(totalUsers !== null ? { users: totalUsers } : {}),
        ...(totalTeams !== null ? { teams: totalTeams } : {}),
        ...(activeApiKeys !== null ? { "api-keys": activeApiKeys } : {}),
        ...(activeShares !== null ? { shares: activeShares } : {}),
      },
    };
  }
);
