// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ShareError from "@/app/share/ShareError";

describe("ShareError", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the retired share guidance with rich steps and actions", async () => {
    render(<ShareError />);

    expect(screen.getByText("This share link is outdated")).toBeTruthy();
    expect(screen.getByText("Studio").tagName).toBe("STRONG");
    expect(screen.getByText("JSON export").tagName).toBe("STRONG");
    expect(
      screen.getByRole("link", { name: /Open Studio to Import/i })
    ).toHaveProperty("href", expect.stringContaining("/studio"));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });
});
