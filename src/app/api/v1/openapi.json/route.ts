import { trackdrawOpenApiSchema } from "@/lib/api/openapi";

export function GET() {
  return Response.json(trackdrawOpenApiSchema, {
    headers: {
      "cache-control": "public, max-age=300",
    },
  });
}
