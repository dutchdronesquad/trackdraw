import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUserFromHeaders(request.headers);
    return Response.json({
      ok: true,
      user,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to resolve session",
      },
      { status: 500 }
    );
  }
}
