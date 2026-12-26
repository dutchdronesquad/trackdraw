// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "use-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import landing from "@lang/en-US/landing.json";
import { ContactForm } from "@/components/landing/ContactForm";

const copy = landing.contact.form;

beforeEach(() => {
  render(
    <IntlProvider locale="en" messages={{ landing }}>
      <ContactForm />
    </IntlProvider>
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("opens a problem as a prefilled GitHub issue", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  fireEvent.change(screen.getByLabelText(copy.subject), {
    target: { value: "Gate moves" },
  });
  fireEvent.change(screen.getByLabelText(copy.message), {
    target: { value: "It jumps back." },
  });
  fireEvent.click(screen.getByRole("button", { name: copy.openGitHub }));

  const url = new URL(String(open.mock.calls[0][0]));
  expect(url.pathname).toBe("/dutchdronesquad/trackdraw/issues/new");
  expect(url.searchParams.get("title")).toBe("Gate moves");
  expect(url.searchParams.get("body")).toContain("It jumps back.");
});

it("offers email only for account questions and keeps the text", () => {
  fireEvent.change(screen.getByLabelText(copy.message), {
    target: { value: "Please help." },
  });
  fireEvent.click(screen.getByLabelText(copy.topics.account.label));

  expect(screen.queryByRole("button", { name: copy.openGitHub })).toBeNull();
  expect(screen.getByRole("button", { name: copy.openEmail })).toBeTruthy();
  expect(screen.getByText(/info@trackdraw\.app/)).toBeTruthy();
  expect(
    (screen.getByLabelText(copy.message) as HTMLTextAreaElement).value
  ).toBe("Please help.");
});
