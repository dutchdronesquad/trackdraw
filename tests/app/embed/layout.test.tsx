import { describe, expect, it, vi } from "vitest";
const pick = vi.hoisted(() =>
  vi.fn(async (_locale: string, namespaces: readonly string[]) =>
    Object.fromEntries(namespaces.map((namespace) => [namespace, {}]))
  )
);
vi.mock("@/i18n/catalogs", () => ({ pickCatalogNamespaces: pick }));
vi.mock("@/i18n/server", () => ({ getLocale: async () => "en" }));
import { loadRouteCatalog } from "@/i18n/route-catalog";
describe("embed layout", () => {
  it("keeps embed messages scoped to the share namespace", async () => {
    const catalog = await loadRouteCatalog({ data: "/embed/token" });
    expect(Object.keys(catalog.messages).join(",")).toBe("common,editor,share");
    expect(pick).toHaveBeenCalledWith("en", ["common", "editor", "share"]);
  });
});
