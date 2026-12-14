import { expect, it } from "vitest";
import { protectDocumentResponse } from "@/lib/server/document-response";
it("preserves document status and cookies while preventing public caching", async () => {
  const result = protectDocumentResponse(
    new Request("https://trackdraw.test/dashboard"),
    new Response("private", {
      status: 403,
      headers: {
        "Content-Type": "text/html",
        "Set-Cookie": "session=local; HttpOnly",
        Vary: "Accept-Encoding",
      },
    })
  );
  expect(result.status).toBe(403);
  expect(await result.text()).toBe("private");
  expect(result.headers.get("set-cookie")).toBe("session=local; HttpOnly");
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(result.headers.get("vary")).toBe(
    "Accept-Encoding, Cookie, Accept-Language"
  );
});
it("protects Start RPC without changing existing public API response contracts", () => {
  const response = Response.json(
    { ok: true },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
  expect(
    protectDocumentResponse(
      new Request("https://trackdraw.test/api/v1/openapi.json"),
      response
    )
  ).toBe(response);
  expect(
    protectDocumentResponse(
      new Request("https://trackdraw.test/api/_server/function"),
      response
    ).headers.get("cache-control")
  ).toBe("no-store");
});
