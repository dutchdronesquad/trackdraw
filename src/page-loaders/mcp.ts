import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { redirect } from "@tanstack/react-router";
import { z } from "zod";
export const loadConsent = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(z.string().max(16384))
  .handler(async ({ data: query }) => {
    const { getConsentRequest } = await import("@/lib/server/mcp/connections");
    return getConsentRequest(query, getRequestHeaders());
  });
export const loadConnections = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getCurrentUserFromHeaders } =
      await import("@/lib/server/auth-session");
    const { listMcpConnections } = await import("@/lib/server/mcp/connections");
    const user = await getCurrentUserFromHeaders(getRequestHeaders());
    if (!user)
      throw redirect({ href: "/login?callbackURL=%2Fmcp%2Fconnections" });
    return listMcpConnections(user.id);
  }
);
