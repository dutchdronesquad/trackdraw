import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultDesign } from "@/lib/track/design";

vi.mock("@tanstack/react-start/server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  resolveShareView: vi.fn(),
}));
vi.mock("@/lib/server/share-resolution", () => ({
  resolveShareView: mocks.resolveShareView,
}));
import { getSharePageData } from "@/lib/server/share-page-data";

beforeEach(() => vi.resetAllMocks());

describe("share page data", () => {
  it("supplies the resolved track to metadata and content", async () => {
    const resolvedShare = {
      source: "stored",
      status: "available",
      design: createDefaultDesign(),
      studioSeedToken: "seed",
      title: "Track",
      description: "Track description",
    };
    mocks.resolveShareView.mockResolvedValue(resolvedShare);
    await expect(getSharePageData("share")).resolves.toEqual({
      resolvedShare,
    });
    expect(mocks.resolveShareView).toHaveBeenCalledWith("share");
  });

  it.each(["expired", "revoked", "retired", "invalid"])(
    "preserves the %s status",
    async (status) => {
      mocks.resolveShareView.mockResolvedValue({
        source:
          status === "expired" || status === "revoked" ? "stored" : "legacy",
        status,
      });
      expect((await getSharePageData("share")).resolvedShare.status).toBe(
        status
      );
    }
  );
});
