import { afterEach, expect, it, vi } from "vitest";
import { previewAccess } from "@/lib/server/preview-access";
const origin = "https://preview.trackdraw.app";
const password = "test-only-password".repeat(2);
const env = {
  PREVIEW_PASSWORD: password,
  PREVIEW_LOGIN_LIMIT: { limit: vi.fn(async () => ({ success: true })) },
};
function login(value = password, next = "/studio?a=1&b=2", source = origin) {
  const body = new URLSearchParams({ password: value, next });
  return previewAccess(
    new Request(origin + "/api/preview/login", {
      method: "POST",
      headers: {
        Origin: source,
        "Content-Length": String(body.toString().length),
        "CF-Connecting-IP": "192.0.2.1",
      },
      body,
    }),
    env
  );
}

afterEach(() => vi.useRealTimers());

it.each([
  "/studio",
  "/assets/app.js",
  "/locales/en.json",
  "/api/mcp",
  "/.well-known/oauth-authorization-server",
  "/share/example",
  "/embed/example",
])("locks %s without a session", async (path) => {
  const result = await previewAccess(
    new Request(origin + path, {
      headers: { Authorization: "Bearer example" },
    }),
    env
  );
  expect(result?.status).toBe(401);
  expect(result?.headers.get("Cache-Control")).toContain("no-store");
});
it("shows a self-contained login page and fails closed on missing configuration", async () => {
  const request = new Request(origin + "/studio?a=1&b=2", {
    headers: { Accept: "text/html" },
  });
  const html = await (await previewAccess(request, env))?.text();
  expect(html).toContain("/studio?a=1&amp;b=2");
  expect(html).not.toContain(password);
  // Everything else on the preview host is locked, and the CSP blocks it.
  expect(html).not.toMatch(/<(img|script|link)\b|@import|url\((?!#)/);
  expect((await previewAccess(request, {}))?.status).toBe(503);
  expect(
    (await previewAccess(request, { PREVIEW_PASSWORD: password }))?.status
  ).toBe(503);
});
it("limits login attempts and checks the origin and password", async () => {
  expect((await login(password, "/", "https://trackdraw.app"))?.status).toBe(
    403
  );
  const wrong = await login("wrong");
  expect(wrong?.status).toBe(401);
  expect(await wrong?.text()).toContain(
    '<p class="error" id="error" role="alert">Incorrect password.'
  );
  expect(env.PREVIEW_LOGIN_LIMIT.limit).toHaveBeenCalledWith({
    key: "192.0.2.1",
  });
  env.PREVIEW_LOGIN_LIMIT.limit.mockResolvedValueOnce({ success: false });
  expect((await login())?.status).toBe(429);
  expect(
    (await login(password, "//other.example"))?.headers.get("location")
  ).toBe(origin + "/");
});
it("issues a host-only session which expires after 30 days or on rotation", async () => {
  vi.useFakeTimers();
  const response = await login();
  expect(response?.status).toBe(303);
  expect(response?.headers.get("location")).toBe(origin + "/studio?a=1&b=2");
  const header = response!.headers.get("set-cookie")!;
  expect(header).toContain(
    "Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax"
  );
  const cookie = header.split(";")[0];
  const request = new Request(origin + "/studio", {
    headers: { cookie: "other=1; " + cookie },
  });
  expect(await previewAccess(request, env)).toBeNull();
  expect(
    (
      await previewAccess(
        new Request("https://dev.trackdraw.app", { headers: { cookie } }),
        env
      )
    )?.status
  ).toBe(401);
  expect(
    (
      await previewAccess(request, {
        ...env,
        PREVIEW_PASSWORD: password + "changed",
      })
    )?.status
  ).toBe(401);
  vi.advanceTimersByTime(30 * 86400000);
  expect((await previewAccess(request, env))?.status).toBe(401);
});

it("returns only a disallow rule for public robots.txt", async () => {
  const robots = await previewAccess(new Request(origin + "/robots.txt"), env);
  expect(robots?.status).toBe(200);
  expect(await robots?.text()).toBe("User-agent: *\nDisallow: /\n");
});
