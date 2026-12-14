// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ShareExpired from "@/app/share/ShareExpired";

describe("ShareExpired", () => {
  afterEach(() => {
    cleanup();
  });

  it("explains temporary expiry separately from account-published shares", async () => {
    render(<ShareExpired />);

    expect(screen.getByText("This share link has expired")).toBeTruthy();
    expect(
      screen.getByText(/Temporary TrackDraw share links expire/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/Account-published project links stay live/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/account-published link for longer-lived read-only/i)
    ).toBeTruthy();
  });
});
