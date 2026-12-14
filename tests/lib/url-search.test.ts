import { expect, it } from "vitest";
import { parseUrlSearch, stringifyUrlSearch } from "@/lib/url-search";
it("retains numeric-looking IDs, repeated values and signed callback strings", () => {
  const input =
    "?year=2026&project=00123&scope=a&scope=b&callbackURL=%2Fstudio%3Fproject%3D00123&signed=a%2Bb%2Fc%3D";
  const result = parseUrlSearch(input);
  expect(result).toEqual({
    year: "2026",
    project: "00123",
    scope: ["a", "b"],
    callbackURL: "/studio?project=00123",
    signed: "a+b/c=",
  });
  expect(parseUrlSearch(stringifyUrlSearch(result))).toEqual(result);
});
