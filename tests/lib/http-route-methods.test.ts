import { expect, it } from "vitest";
import { httpMethodFallbacks } from "@/lib/http-route-methods";
it("returns empty method rejection instead of an HTML success document", async () => {
  const response = httpMethodFallbacks("GET").ANY();
  expect(response.status).toBe(405);
  expect(new Set(response.headers.get("Allow")?.split(", "))).toEqual(
    new Set(["OPTIONS", "GET", "HEAD"])
  );
  expect(response.headers.has("content-type")).toBe(false);
  expect(await response.text()).toBe("");
});
it("advertises implicit HEAD only for readable endpoints", () => {
  const read = httpMethodFallbacks("GET", "POST").OPTIONS();
  expect(read.status).toBe(204);
  expect(new Set(read.headers.get("Allow")?.split(", "))).toEqual(
    new Set(["OPTIONS", "GET", "HEAD", "POST"])
  );
  expect(httpMethodFallbacks("POST").OPTIONS().headers.get("Allow")).toBe(
    "OPTIONS, POST"
  );
});
