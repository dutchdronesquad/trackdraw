// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";

import { afterEach, describe, expect, it, vi } from "vitest";
import landing from "@lang/en-US/landing.json";

vi.mock("@/components/VersionTag", () => ({
  default: () => null,
}));

import { Footer } from "@/components/landing/Footer";

describe("Footer", () => {
  afterEach(cleanup);
  it("uses the request clock instead of a Worker module initialization date", () => {
    render(
      <IntlProvider
        locale="en"
        timeZone="UTC"
        now={new Date("2035-01-01T00:00:00Z")}
        messages={{ landing }}
      >
        <Footer />
      </IntlProvider>
    );
    expect(screen.getByText(/© 2035/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Docs" }).getAttribute("href")
    ).toBe("/docs");
  });
  it("does not prefetch repeated legal links from persistent public surfaces", () => {
    render(
      <IntlProvider locale="en-US" messages={{ landing }}>
        <Footer />
      </IntlProvider>
    );

    expect(
      screen
        .getByRole("link", { name: /privacy/i })
        .getAttribute("data-preload")
    ).toBe("false");
    expect(
      screen.getByRole("link", { name: /terms/i }).getAttribute("data-preload")
    ).toBe("false");
  });
});
