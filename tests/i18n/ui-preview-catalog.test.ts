// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { loadUiPreviewCatalog } from "@/i18n/ui-preview-catalog";
afterEach(() => {
  document.cookie = "trackdraw-locale=; Max-Age=0; Path=/";
  vi.unstubAllGlobals();
});
it("loads the public UI shell catalogs using the persisted locale", async () => {
  document.cookie = "trackdraw-locale=nl; Path=/";
  const fetcher = vi.fn(async (_url: string) =>
    Response.json({ title: "preview" })
  );
  vi.stubGlobal("fetch", fetcher);
  const catalog = await loadUiPreviewCatalog("/studio");
  expect(catalog.locale).toBe("nl");
  expect(Object.keys(catalog.messages)).toContain("editor");
  expect(fetcher).toHaveBeenCalledWith("/locales/nl-NL/editor.json");
  expect(
    fetcher.mock.calls.every(([url]) => !String(url).startsWith("/api"))
  ).toBe(true);
});
it("reads English-only legal messages from the English directory", async () => {
  document.cookie = "trackdraw-locale=nl; Path=/";
  const fetcher = vi.fn(async (_url: string) => Response.json({}));
  vi.stubGlobal("fetch", fetcher);
  await loadUiPreviewCatalog("/privacy");
  expect(fetcher).toHaveBeenCalledWith("/locales/en-US/legal.json");
});
it("rejects missing static catalogs instead of accepting an HTML fallback", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 }))
  );
  await expect(loadUiPreviewCatalog("/studio")).rejects.toThrow(
    "Could not load preview messages"
  );
});
