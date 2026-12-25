// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { IntlProvider } from "use-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import common from "@lang/en-US/common.json";
import landing from "@lang/en-US/landing.json";
import { PublicMobileMenu } from "@/components/landing/PublicMobileMenu";
import { usePublicNavigation } from "@/components/landing/PublicNavbar";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-router")>();
  const { createRouterDouble } = await import("../../helpers/router");
  return { ...actual, ...createRouterDouble() };
});

function Menu() {
  const [open, setOpen] = useState(false);
  return (
    <PublicMobileMenu
      items={usePublicNavigation("contact")}
      open={open}
      onOpenChange={setOpen}
    />
  );
}

beforeEach(() => {
  localStorage.clear();
  render(
    <IntlProvider locale="en" timeZone="UTC" messages={{ common, landing }}>
      <Menu />
    </IntlProvider>
  );
});
afterEach(() => cleanup());

const trigger = () => screen.getByRole("button", { name: "Navigate" });

it("lists every destination and marks the current page", async () => {
  const user = userEvent.setup();
  await user.click(trigger());
  const menu = within(screen.getByRole("dialog"));
  expect(
    menu.getAllByRole("link").map((link) => link.getAttribute("href"))
  ).toEqual(["/", "/#features", "/docs", "/#faq", "/contact", "/studio"]);
  expect(document.activeElement).toBe(menu.getAllByRole("link")[0]);
  expect(
    menu.getByRole("link", { name: "Contact" }).getAttribute("aria-current")
  ).toBe("page");
  expect(menu.getByRole("combobox", { name: "Language" }).textContent).toBe(
    "English"
  );
});

it("closes with the menu button, Escape and the backdrop", async () => {
  const user = userEvent.setup();
  await user.click(trigger());
  await user.click(trigger());
  expect(screen.queryByRole("dialog")).toBeNull();

  await user.click(trigger());
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger());

  await user.click(trigger());
  await user.click(screen.getByRole("dialog"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("switches the theme without closing", async () => {
  const user = userEvent.setup();
  await user.click(trigger());
  await user.click(screen.getByRole("button", { name: "Dark" }));
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(
    screen.getByRole("button", { name: "Dark" }).getAttribute("aria-pressed")
  ).toBe("true");
  expect(screen.getByRole("dialog")).toBeTruthy();
});
