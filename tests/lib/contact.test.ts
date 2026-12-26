import { expect, it } from "vitest";
import { buildContactEmailUrl, isPublicTopic } from "@/lib/contact";

it("keeps spaces, line breaks and special characters in the email", () => {
  const url = buildContactEmailUrl(" Q&A + more ", "One\nTwo & three\n");
  expect(url).toBe(
    "mailto:info@trackdraw.app?subject=Q%26A%20%2B%20more&body=One%0D%0ATwo%20%26%20three"
  );
});

it("only sends problems and ideas to the public tracker", () => {
  const topics = [
    "bug",
    "idea",
    "question",
    "collaboration",
    "account",
  ] as const;
  expect(topics.filter(isPublicTopic)).toEqual(["bug", "idea"]);
});
