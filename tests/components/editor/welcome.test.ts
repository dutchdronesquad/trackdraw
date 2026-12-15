import { describe, expect, it } from "vitest";
import { shouldShowStarterForDesign } from "@/lib/editor/welcome";

describe("welcome eligibility", () => {
  it("shows starter guidance only for empty default designs", () => {
    expect(
      shouldShowStarterForDesign({ title: "New Track", shapeCount: 0 })
    ).toBe(true);
    expect(
      shouldShowStarterForDesign({ title: "Club layout", shapeCount: 0 })
    ).toBe(false);
    expect(
      shouldShowStarterForDesign({ title: "New Track", shapeCount: 1 })
    ).toBe(false);
  });
});
