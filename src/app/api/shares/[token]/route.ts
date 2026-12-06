import { NextResponse } from "next/server";
import { auditEventTypes } from "@/lib/audit-events";
import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { canManageShare } from "@/lib/server/share-management";
import { isTrustedRequest } from "@/lib/server/csrf";
import { resolveStoredShare, revokeShare } from "@/lib/server/shares";
import { recordAuditEvent } from "@/lib/server/audit";

type ShareTokenRouteContext = {
  params: Promise<{
    token: string;
  }>;
};

async function authorizeOwnedShare(
  request: Request,
  context: ShareTokenRouteContext
) {
  const { token } = await context.params;

  if (!token.trim()) {
    return {
      error: NextResponse.json(
        { ok: false, error: "Missing share token" },
        { status: 400 }
      ),
    };
  }

  const resolved = await resolveStoredShare(token);
  if (resolved.status === "missing") {
    return {
      error: NextResponse.json(
        { ok: false, error: "Share not found" },
        { status: 404 }
      ),
    };
  }

  const { share } = resolved;

  if (!share.ownerUserId) {
    return {
      error: NextResponse.json(
        { ok: false, error: "Forbidden" },
        { status: 403 }
      ),
    };
  }

  const user = await getCurrentUserFromHeaders(request.headers);
  if (!user) {
    return {
      error: NextResponse.json(
        { ok: false, error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (!(await canManageShare(user.id, token))) {
    return {
      error: NextResponse.json(
        { ok: false, error: "Forbidden" },
        { status: 403 }
      ),
    };
  }

  return { share, status: resolved.status, token, user };
}

export async function DELETE(
  request: Request,
  context: ShareTokenRouteContext
) {
  if (!isTrustedRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden" },
      { status: 403 }
    );
  }

  try {
    const authorized = await authorizeOwnedShare(request, context);
    if ("error" in authorized) {
      return authorized.error;
    }

    await revokeShare(authorized.token, authorized.user.id);
    await recordAuditEvent({
      actorUserId: authorized.user.id,
      targetUserId: authorized.user.id,
      eventType: auditEventTypes.shareRevoked,
      entityType: "share",
      entityId: authorized.token,
      metadata: {
        initiatedBy: "owner",
        projectId: authorized.share.projectId,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[TrackDraw] Failed to revoke share", { error });
    return NextResponse.json(
      { ok: false, error: "Failed to revoke share" },
      { status: 500 }
    );
  }
}
