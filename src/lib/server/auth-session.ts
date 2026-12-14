import "@tanstack/react-start/server-only";

import { getSessionCookie } from "better-auth/cookies";
import { parseAccountRole, type AccountRole } from "@/lib/account/roles";
import { getDatabase } from "@/lib/server/db";
import { recordAuthenticatedAccountActivity } from "@/lib/server/account-activity";

export type CurrentUser = {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  role: AccountRole;
  productAnalyticsEnabled?: boolean;
};

type SessionUserRow = {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  role: string | null;
  expiresAt: string;
  bannedAt: string | null;
  productAnalyticsEnabled: number | null;
  lastActiveAt: string | null;
};

function getAuthSecret() {
  return process.env.BETTER_AUTH_SECRET ?? process.env.AUTH_SECRET ?? null;
}

async function importHmacKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
}

function decodeBase64Signature(signature: string) {
  const binaryString = atob(signature);
  const bytes = new Uint8Array(binaryString.length);

  for (let index = 0; index < binaryString.length; index += 1) {
    bytes[index] = binaryString.charCodeAt(index);
  }

  return bytes;
}

async function verifySignedCookieValue(value: string, secret: string) {
  const signatureStart = value.lastIndexOf(".");
  if (signatureStart < 1) {
    return null;
  }

  const signedValue = value.slice(0, signatureStart);
  const signature = value.slice(signatureStart + 1);

  if (signature.length !== 44 || !signature.endsWith("=")) {
    return null;
  }

  try {
    const key = await importHmacKey(secret);
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      decodeBase64Signature(signature),
      new TextEncoder().encode(signedValue)
    );

    return isValid ? signedValue : null;
  } catch {
    return null;
  }
}

async function readSessionTokenFromHeaders(requestHeaders: Headers) {
  const secret = getAuthSecret();
  if (!secret) {
    return null;
  }

  const cookieValue = getSessionCookie(requestHeaders);
  return cookieValue
    ? await verifySignedCookieValue(cookieValue, secret)
    : null;
}

export async function getCurrentUserFromHeaders(
  requestHeaders: Headers
): Promise<CurrentUser | null> {
  const sessionToken = await readSessionTokenFromHeaders(requestHeaders);
  if (!sessionToken) {
    return null;
  }

  const database = await getDatabase();
  const row = await database
    .prepare(
      `
        select
          u.id,
          u.email,
          u.name,
          u.image,
          u.role,
          u.banned_at as bannedAt,
          u.product_analytics_enabled as productAnalyticsEnabled,
          u.last_active_at as lastActiveAt,
          s.expiresAt
        from sessions s
        inner join users u on u.id = s.userId
        where s.token = ?
        limit 1
      `
    )
    .bind(sessionToken)
    .first<SessionUserRow>();

  if (!row) {
    return null;
  }

  const now = new Date();
  const expiresAt = new Date(row.expiresAt).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) {
    return null;
  }

  if (row.bannedAt) {
    return null;
  }

  await recordAuthenticatedAccountActivity(database, row, now);

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    image: row.image,
    role: parseAccountRole(row.role),
    productAnalyticsEnabled: row.productAnalyticsEnabled !== 0,
  };
}
