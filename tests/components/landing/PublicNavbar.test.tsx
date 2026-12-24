// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import { afterEach, expect, it } from "vitest";
import landing from "@lang/en-US/landing.json";
import {
  PublicNavbar,
  PublicLinks,
  usePublicNavigation,
} from "@/components/landing/PublicNavbar";

function Header({ page }: { page: "home" | "docs" }) {
  const items = usePublicNavigation(page);
  return (
    <PublicNavbar markOnly={page === "docs"}>
      <PublicLinks items={items} />
    </PublicNavbar>
  );
}

afterEach(cleanup);

it.each(["home", "docs"] as const)(
  "links from %s to the public site and the correct homepage sections",
  (page) => {
    render(
      <IntlProvider locale="en" messages={{ landing }}>
        <Header page={page} />
      </IntlProvider>
    );
    const nav = within(screen.getByRole("navigation"));
    const href = (name: string) =>
      nav.getByRole("link", { name }).getAttribute("href");
    expect(href("TrackDraw")).toBe("/");
    expect(href("Home")).toBe(page === "home" ? "#top" : "/");
    expect(href("Features")).toBe(page === "home" ? "#features" : "/#features");
    expect(href("FAQ")).toBe(page === "home" ? "#faq" : "/#faq");
    expect(href("Docs")).toBe("/docs");
    expect(href("Contact")).toBe("/contact");
  }
);
