// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
const locale = vi.hoisted(() => vi.fn(async () => "en"));
const pick = vi.hoisted(() =>
  vi.fn(async () => ({ common: { title: "Catalog" } }))
);
vi.mock("@/i18n/server", () => ({ getLocale: locale }));
vi.mock("@/i18n/catalogs", () => ({ pickCatalogNamespaces: pick }));
import { createRouteCatalogLoader } from "@/i18n/route-catalog";
afterEach(() => {
  document.cookie = "trackdraw-locale=; Max-Age=0; Path=/";
});
it("reuses public catalogs across dialog navigation but isolates locale changes and Router instances", async () => {
  const load = createRouteCatalogLoader();
  document.cookie = "trackdraw-locale=en; Path=/";
  await Promise.all([load("/studio"), load("/studio")]);
  expect(pick).toHaveBeenCalledTimes(1);
  document.cookie = "trackdraw-locale=nl; Path=/";
  locale.mockResolvedValue("nl");
  await load("/studio");
  expect(pick).toHaveBeenCalledTimes(2);
  await createRouteCatalogLoader()("/studio");
  expect(pick).toHaveBeenCalledTimes(3);
});

it.each(["/share/example", "/embed/example"])(
  "loads shape measurements for a direct read-only visit to %s",
  async (pathname) => {
    await createRouteCatalogLoader()(pathname);
    expect(pick).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.arrayContaining(["shapes"])
    );
  }
);
