import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("sitemap metadata", () => {
  it("includes public routes without exposing gallery or shared tracks", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://trackdraw.test");
    const entries = await sitemap();
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://trackdraw.test",
      "https://trackdraw.test/studio",
      "https://trackdraw.test/bio",
      "https://trackdraw.test/contact",
      "https://trackdraw.test/privacy",
      "https://trackdraw.test/terms",
    ]);
  });
});
