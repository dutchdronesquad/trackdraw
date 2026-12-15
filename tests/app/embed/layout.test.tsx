import { describe, expect, it, vi } from "vitest";
const pick = vi.hoisted(() =>
  vi.fn(async (_locale: string, namespaces: readonly string[]) =>
    Object.fromEntries(namespaces.map((namespace) => [namespace, {}]))
  )
);
vi.mock("@/i18n/catalogs", () => ({ pickCatalogNamespaces: pick }));
vi.mock("@/i18n/server", () => ({ getLocale: async () => "en" }));
import { loadRouteCatalog } from "@/i18n/route-catalog";
describe("viewer route catalogs", () => {
  it("includes feedback dialog translations on shared tracks", async () => {
    const catalog = await loadRouteCatalog({ data: "/share/token" });
    expect(Object.keys(catalog.messages)).toEqual([
      "common",
      "dialogs",
      "editor",
      "share",
      "shapes",
    ]);
  });

  it("includes the feedback dialog used by the embed viewer", async () => {
    const catalog = await loadRouteCatalog({ data: "/embed/token" });
    expect(Object.keys(catalog.messages).join(",")).toBe(
      "common,dialogs,editor,share,shapes"
    );
    expect(pick).toHaveBeenCalledWith("en", [
      "common",
      "dialogs",
      "editor",
      "share",
      "shapes",
    ]);
  });
});
