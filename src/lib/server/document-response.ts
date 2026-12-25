import { isDevelopmentBuild } from "../seo";

/** Request-rendered documents and Start RPC may contain session or locale data. */
export function protectDocumentResponse(request: Request, response: Response) {
  if (
    !response.headers.get("content-type")?.includes("text/html") &&
    !new URL(request.url).pathname.startsWith("/api/_server/")
  )
    return response;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  if (isDevelopmentBuild()) headers.set("X-Robots-Tag", "noindex, nofollow");
  const vary = new Set(
    (headers.get("Vary") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  );
  vary.add("Cookie");
  vary.add("Accept-Language");
  headers.set("Vary", [...vary].join(", "));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
