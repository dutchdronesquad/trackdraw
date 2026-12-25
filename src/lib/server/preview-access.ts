import { createHmac, timingSafeEqual } from "node:crypto";
import { previewLogin } from "./preview-login";

const cookieName = "__Host-trackdraw-preview";
const lifetime = 30 * 24 * 60 * 60;
const login = "/api/preview/login";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

export type PreviewEnv = {
  PREVIEW_PASSWORD?: string;
  PREVIEW_LOGIN_LIMIT?: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  ASSETS?: { fetch(request: Request): Promise<Response> };
};

function signature(secret: string, host: string, expires: number) {
  return createHmac("sha256", secret)
    .update(`preview:${host}:${expires}`)
    .digest("base64url");
}

function matches(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function destination(value: string, origin: string) {
  try {
    const target = new URL(value, origin);
    if (
      target.origin === origin &&
      !target.username &&
      !target.password &&
      target.pathname !== login
    )
      return target.href;
  } catch {
    // Invalid return paths go to the preview homepage.
  }
  return origin + "/";
}

function locked(url: URL, message = "", status = 401) {
  return new Response(previewLogin(login, url.pathname + url.search, message), {
    status,
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      ...(status === 429 ? { "Retry-After": "60" } : {}),
    },
  });
}

export async function previewAccess(
  request: Request,
  env: PreviewEnv
): Promise<Response | null> {
  const url = new URL(request.url);
  // Cloudflare appends origin rules only when robots.txt returns 200.
  if (
    url.pathname === "/robots.txt" &&
    (request.method === "GET" || request.method === "HEAD")
  ) {
    return new Response(
      request.method === "HEAD" ? null : "User-agent: *\nDisallow: /\n",
      {
        headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
      }
    );
  }
  const secret = env.PREVIEW_PASSWORD;
  if (!secret || secret.length < 32 || !env.PREVIEW_LOGIN_LIMIT)
    return new Response("Preview unavailable", { status: 503, headers });

  const now = Math.floor(Date.now() / 1000);
  if (url.pathname === login && request.method === "POST") {
    if (
      request.headers.get("Origin") !== url.origin ||
      request.headers.get("Content-Type")?.split(";")[0] !==
        "application/x-www-form-urlencoded"
    )
      return new Response(null, { status: 403, headers });
    const { success } = await env.PREVIEW_LOGIN_LIMIT.limit({
      key: request.headers.get("CF-Connecting-IP") ?? "unknown",
    });
    if (!success)
      return locked(url, "Too many attempts. Try again in a minute.", 429);
    const length = Number(request.headers.get("Content-Length"));
    if (!length || length > 16384)
      return new Response(null, { status: 413, headers });
    const form = new URLSearchParams(await request.text());
    const target = destination(form.get("next") ?? "/", url.origin);
    if (!matches(secret, form.get("password") ?? ""))
      return locked(new URL(target), "Incorrect password. Try again.");
    const expires = now + lifetime;
    return new Response(null, {
      status: 303,
      headers: {
        ...headers,
        Location: target,
        "Set-Cookie": `${cookieName}=${expires}.${signature(secret, url.host, expires)}; Path=/; Max-Age=${lifetime}; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }

  const cookie = request.headers
    .get("Cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  if (cookie) {
    const expires = Number(cookie.split(".")[0]);
    if (
      Number.isSafeInteger(expires) &&
      expires > now &&
      matches(cookie, `${expires}.${signature(secret, url.host, expires)}`)
    )
      return null;
  }
  if (
    request.method === "GET" &&
    request.headers.get("Accept")?.includes("text/html")
  )
    return locked(url);
  return new Response(null, { status: 401, headers });
}
