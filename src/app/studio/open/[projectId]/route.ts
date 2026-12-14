import { getSiteUrl } from "@/lib/seo";
import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { getProjectForUser } from "@/lib/server/projects";

// Resolve the authenticated opening link before entering the browser editor.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const user = await getCurrentUserFromHeaders(request.headers);
  const path = `/studio/open/${encodeURIComponent(projectId)}`;
  if (!user) {
    const response = new Response(null, {
      status: 307,
      headers: {
        Location: new URL(
          `/login?callbackURL=${encodeURIComponent(path)}`,
          getSiteUrl()
        ).href,
        "Cache-Control": "no-store",
      },
    });
    return response;
  }
  if (!(await getProjectForUser(projectId, user.id)))
    return new Response("Not found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  return new Response(null, {
    status: 307,
    headers: {
      Location: new URL(
        `/studio?project=${encodeURIComponent(projectId)}`,
        getSiteUrl()
      ).href,
      "Cache-Control": "no-store",
    },
  });
}
