import "server-only";
import { getSiteUrl } from "@/lib/seo";
import { getAuth } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { getDesktopAuthorization } from "./oauth";

/** Reuse the original session so Better Auth retains its real age and security checks.
 * The signed cookie exists only inside this request; it never reaches the native host.
 */
export async function getDesktopSettingsHeaders(request: Request) {
  const account = await getDesktopAuthorization(request);
  if (!account)
    return { ok: false, error: "invalid_token", status: 401 } as const;
  if (!account.settingsAccess)
    return { ok: false, error: "permission", status: 403 } as const;
  if (!account.sessionId)
    return { ok: false, error: "reauth_required", status: 401 } as const;
  const db = await getDatabase();
  const session = await db
    .prepare("SELECT token, expiresAt FROM sessions WHERE id=? AND userId=?")
    .bind(account.sessionId, account.id)
    .first<{ token: string; expiresAt: string }>();
  if (
    !session ||
    !Number.isFinite(new Date(session.expiresAt).getTime()) ||
    new Date(session.expiresAt).getTime() <= Date.now()
  )
    return { ok: false, error: "reauth_required", status: 401 } as const;
  const context = await (await getAuth()).$context;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(context.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(session.token)
    )
  );
  const signed = session.token + "." + btoa(String.fromCharCode(...signature));
  const headers = new Headers({
    cookie:
      context.authCookies.sessionToken.name + "=" + encodeURIComponent(signed),
    origin: new URL(getSiteUrl()).origin,
    "content-type": "application/json",
  });
  return {
    ok: true,
    headers,
    teamsAccess: account.teamsAccess,
    origin: new URL(getSiteUrl()).origin,
  } as const;
}
