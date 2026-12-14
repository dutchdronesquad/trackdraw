import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start/server-only", () => ({}));
vi.mock("@/lib/server/csrf", () => ({ isTrustedRequest: vi.fn(() => true) }));

vi.mock("@/lib/server/auth-session", () => ({
  getCurrentUserFromHeaders: vi.fn(),
}));

vi.mock("@/lib/server/audit", () => ({ recordAuditEvent: vi.fn() }));

vi.mock("@/lib/server/share-management", () => ({
  canManageShare: vi.fn(),
}));

vi.mock("@/lib/server/shares", () => ({
  resolveStoredShare: vi.fn(),
  revokeShare: vi.fn(),
}));

import { DELETE } from "@/app/api/shares/[token]/route";
import { recordAuditEvent } from "@/lib/server/audit";
import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { isTrustedRequest } from "@/lib/server/csrf";
import { canManageShare } from "@/lib/server/share-management";
import { resolveStoredShare, revokeShare } from "@/lib/server/shares";
import {
  createStoredShareFixture,
  routeContext,
  testUser,
} from "../../helpers/api-routes";

const share = createStoredShareFixture({
  ownerUserId: testUser.id,
  projectId: "project-1",
  shareType: "published",
});

function context() {
  return routeContext({ token: share.token });
}

describe("share revocation API route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(resolveStoredShare).mockResolvedValue({
      status: "available",
      share,
    });
    vi.mocked(getCurrentUserFromHeaders).mockResolvedValue(testUser);
    vi.mocked(canManageShare).mockResolvedValue(true);
    vi.mocked(isTrustedRequest).mockReturnValue(true);
  });

  it("blocks share revocation before ownership checks when the request is not trusted", async () => {
    vi.mocked(isTrustedRequest).mockReturnValue(false);

    const response = (await DELETE(
      new Request(`http://localhost/api/shares/${share.token}`, {
        method: "DELETE",
      }),
      context()
    )) as Response;

    expect(response.status).toBe(403);
    expect(resolveStoredShare).not.toHaveBeenCalled();
    expect(revokeShare).not.toHaveBeenCalled();
  });

  it("revokes an owned share and records its audit event", async () => {
    const response = (await DELETE(
      new Request(`http://localhost/api/shares/${share.token}`, {
        method: "DELETE",
      }),
      context()
    )) as Response;

    expect(response.status).toBe(200);
    expect(revokeShare).toHaveBeenCalledWith(share.token, testUser.id);
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "share.revoked",
        entityId: share.token,
        metadata: expect.objectContaining({ initiatedBy: "owner" }),
      })
    );
    await expect(response.json()).resolves.toEqual({ ok: true });
  });
});
