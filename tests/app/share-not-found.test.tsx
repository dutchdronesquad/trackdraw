// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ShareNotFound from "@/app/share/[token]/not-found";

describe("ShareNotFound", () => {
  afterEach(() => {
    cleanup();
  });

  it("explains missing links may be revoked without exposing a separate state", async () => {
    render(<ShareNotFound />);

    expect(
      screen.getByText("This shared track could not be opened")
    ).toBeTruthy();
    expect(
      screen.getByText(/may have been revoked by the owner/i)
    ).toBeTruthy();
    expect(screen.getByText(/confirm the share is still active/i)).toBeTruthy();
  });
});
