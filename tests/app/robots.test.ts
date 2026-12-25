import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import { pageHead } from "@/lib/page-head";
import { protectDocumentResponse } from "@/lib/server/document-response";

describe("search indexing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function documentHeaders() {
    return protectDocumentResponse(
      new Request(process.env.NEXT_PUBLIC_SITE_URL!),
      new Response("page", { headers: { "Content-Type": "text/html" } })
    ).headers;
  }

  it("allows public crawling and points at the production sitemap", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://trackdraw.app");
    expect(robots()).toBe(
      "User-Agent: *\nAllow: /\n\nSitemap: https://trackdraw.app/sitemap.xml\nHost: https://trackdraw.app\n"
    );
    expect(pageHead("Home", "", "/").meta).toContainEqual({
      name: "robots",
      content: "index, follow",
    });
    expect(documentHeaders().has("X-Robots-Tag")).toBe(false);
  });

  it("disallows crawling and indexing of development documents", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://preview.trackdraw.app");
    expect(robots()).toBe("User-Agent: *\nDisallow: /\n");
    expect(
      pageHead("Home", "", "/", { index: true, follow: true }).meta
    ).toContainEqual({ name: "robots", content: "noindex, nofollow" });
    expect(documentHeaders().get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
});
