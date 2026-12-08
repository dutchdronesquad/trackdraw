import { z } from "zod";
import { getAuth } from "@/lib/server/auth";
import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { readBoundedRequestBody } from "@/lib/server/bounded-request-body";
import { getDesktopSettingsHeaders } from "@/lib/server/desktop/settings-session";
import * as keys from "@/app/api/account/api-keys/route";
import * as key from "@/app/api/account/api-keys/[keyId]/route";
import * as connections from "@/app/api/account/mcp-connections/route";
import * as connection from "@/app/api/account/mcp-connections/[consentId]/route";
import * as privacy from "@/app/api/product-events/preference/route";
import * as projects from "@/app/api/projects/route";
import * as teamProjects from "@/app/api/team-projects/route";
import * as teams from "@/app/api/teams/route";
import * as succession from "@/app/api/teams/succession/route";
import { teamCommandSchema } from "@/lib/teams";

const inputSchema = z
  .object({
    path: z.string().min(1).max(2048),
    method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
    body: z.unknown().optional(),
  })
  .strict();
const authPaths: Readonly<Record<string, string>> = {
  "/api/auth/update-user": "POST",
  "/api/auth/change-email": "POST",
  "/api/auth/delete-user": "POST",
  "/api/auth/passkey/list-user-passkeys": "GET",
  "/api/auth/passkey/update-passkey": "POST",
  "/api/auth/passkey/delete-passkey": "POST",
};
const headers = { "Cache-Control": "no-store" };
const envelope = (status: number, body: unknown) =>
  Response.json({ status, body }, { headers });

/** A bounded adapter to existing handlers, never a network proxy or cookie exchange. */
export async function POST(request: Request) {
  try {
    const session = await getDesktopSettingsHeaders(request);
    if (!session.ok)
      return envelope(session.status, { ok: false, error: session.error });
    const bounded = await readBoundedRequestBody(request, 16384);
    if (bounded.tooLarge)
      return envelope(413, { ok: false, error: "too_large" });
    const parsed = inputSchema.safeParse(
      JSON.parse(new TextDecoder().decode(bounded.bytes))
    );
    if (!parsed.success)
      return envelope(400, { ok: false, error: "invalid_request" });
    const input = parsed.data;
    const url = new URL(input.path, session.origin);
    if (
      !input.path.startsWith("/") ||
      url.origin !== session.origin ||
      url.hash
    )
      return envelope(400, { ok: false, error: "invalid_request" });
    const path = url.pathname;
    // Key selection needs project listings, never a project payload or team roster.
    const listingQueries: Readonly<Record<string, readonly string[]>> = {
      "/api/projects": ["after"],
      "/api/team-projects": ["teamId", "after"],
      "/api/teams": session.teamsAccess ? ["teamId", "invitationId"] : [],
      "/api/teams/succession": ["teamId", "after"],
    };
    if (
      listingQueries[path] &&
      [...url.searchParams.keys()].some(
        (key) => !listingQueries[path].includes(key)
      )
    )
      return envelope(403, { ok: false, error: "unsupported_operation" });
    const teamManagement =
      (path === "/api/teams" && input.method !== "GET") ||
      path === "/api/teams/succession";
    if (teamManagement && !session.teamsAccess)
      return envelope(403, { ok: false, error: "permission" });
    // Native team permissions never include staff-only recovery commands.
    if (
      path === "/api/teams/succession" &&
      input.method === "POST" &&
      (!input.body ||
        typeof input.body !== "object" ||
        !["apply", "withdraw"].includes(
          String((input.body as Record<string, unknown>).action)
        ))
    )
      return envelope(403, { ok: false, error: "unsupported_operation" });
    if (
      path === "/api/teams" &&
      input.method === "POST" &&
      !teamCommandSchema.safeParse(input.body).success
    )
      return envelope(400, { ok: false, code: "invalid" });
    const upstream = new Request(url, {
      method: input.method,
      headers: session.headers,
      ...(input.method !== "GET"
        ? { body: JSON.stringify(input.body ?? {}) }
        : {}),
    });
    let response: Response;
    const keyId = /^\/api\/account\/api-keys\/([A-Za-z0-9_-]{1,128})$/.exec(
      path
    )?.[1];
    const consentId =
      /^\/api\/account\/mcp-connections\/([A-Za-z0-9_-]{1,128})$/.exec(
        path
      )?.[1];
    if (path === "/api/account/session" && input.method === "GET")
      return envelope(200, {
        ok: true,
        user: await getCurrentUserFromHeaders(session.headers),
      });
    if (authPaths[path] === input.method) {
      // Callbacks stay on TrackDraw; a native client cannot choose an external target.
      if (
        path === "/api/auth/change-email" ||
        path === "/api/auth/delete-user"
      ) {
        const body =
          input.body &&
          typeof input.body === "object" &&
          !Array.isArray(input.body)
            ? input.body
            : {};
        response = await (
          await getAuth()
        ).handler(
          new Request(url, {
            method: "POST",
            headers: session.headers,
            body: JSON.stringify({ ...body, callbackURL: "/studio" }),
          })
        );
      } else response = await (await getAuth()).handler(upstream);
    } else if (path === "/api/account/api-keys" && input.method === "GET")
      response = await keys.GET(upstream);
    else if (path === "/api/account/api-keys" && input.method === "POST")
      response = await keys.POST(upstream);
    else if (keyId && input.method === "DELETE")
      response = await key.DELETE(upstream, {
        params: Promise.resolve({ keyId }),
      });
    else if (keyId && input.method === "PATCH")
      response = await key.PATCH(upstream, {
        params: Promise.resolve({ keyId }),
      });
    else if (path === "/api/account/mcp-connections" && input.method === "GET")
      response = await connections.GET(upstream);
    else if (consentId && input.method === "DELETE")
      response = await connection.DELETE(upstream, {
        params: Promise.resolve({ consentId }),
      });
    else if (
      path === "/api/product-events/preference" &&
      input.method === "GET"
    )
      response = await privacy.GET(upstream);
    else if (
      path === "/api/product-events/preference" &&
      input.method === "PUT"
    )
      response = await privacy.PUT(upstream);
    else if (path === "/api/projects" && input.method === "GET")
      response = await projects.GET(upstream);
    else if (path === "/api/team-projects" && input.method === "GET")
      response = await teamProjects.GET(upstream);
    else if (path === "/api/teams" && input.method === "GET")
      response = await teams.GET(upstream);
    else if (path === "/api/teams" && input.method === "POST")
      response = await teams.POST(upstream);
    else if (path === "/api/teams/succession" && input.method === "GET")
      response = await succession.GET(upstream);
    else if (path === "/api/teams/succession" && input.method === "POST")
      response = await succession.POST(upstream);
    else return envelope(403, { ok: false, error: "unsupported_operation" });
    // Never relay Set-Cookie, redirects, request headers, or session credentials.
    return envelope(response.status, await response.json());
  } catch (error) {
    if (error instanceof SyntaxError)
      return envelope(400, { ok: false, error: "invalid_request" });
    return envelope(503, { ok: false, error: "unavailable" });
  }
}
