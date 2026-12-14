// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ShareRevoked from "@/app/share/ShareRevoked";

describe("ShareRevoked", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders revoked share guidance with recovery steps", async () => {
    render(<ShareRevoked />);

    expect(screen.getByText("This share link was revoked")).toBeTruthy();
    expect(screen.getByText("JSON export").tagName).toBe("STRONG");
    expect(
      screen.getByRole("link", { name: /Open Studio to Import/i })
    ).toHaveProperty("href", expect.stringContaining("/studio"));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
