// @vitest-environment happy-dom

import { render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";

import { describe, expect, it, vi } from "vitest";
import landing from "@lang/en-US/landing.json";

vi.mock("@/components/VersionTag", () => ({
  default: () => null,
}));

import { Footer } from "@/components/landing/Footer";

describe("Footer", () => {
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
