// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl";
import { expect, it, vi } from "vitest";
import landing from "@lang/en-US/landing.json";
import Home from "@/components/landing/HomePage";
import type { ReactNode } from "react";

// The shared router double does not interpolate splat parameters.
vi.mock("@/app/docs/links", () => ({
  GuideLink: ({ slug, children }: { slug: string; children: ReactNode }) => (
    <a href={`/docs/${slug}`}>{children}</a>
  ),
}));

vi.mock("@/components/VersionTag", () => ({ default: () => null }));
vi.mock("@/components/landing/PublicSiteHeader", () => ({
  PublicSiteHeader: () => null,
}));

it("links each Studio task to a guide and separates developer resources", () => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    <IntlProvider locale="en" timeZone="UTC" messages={{ landing }}>
      <Home />
    </IntlProvider>
  );
  expect(page.querySelector('a[href="/studio"]')).toBeTruthy();
  expect(page.querySelector('a[href="/gallery"]')).toBeNull();
  const guides = page.querySelectorAll("#in-depth a");
  expect(Array.from(guides, (a) => a.getAttribute("href"))).toEqual([
    "/docs/venue",
    "/docs/edit-race-line",
    "/docs/track-check",
    "/docs/race-pack",
  ]);
  expect(
    page.querySelector('footer a[href="https://developers.trackdraw.app/"]')
      ?.textContent
  ).toBe("Developers");
  expect(page.querySelector("video")?.getAttribute("preload")).toBe("none");
  expect(page.querySelector("video[autoplay]")).toBeNull();
  const video = page.querySelector("video")!;
  expect(video.hasAttribute("loop")).toBe(true);
  expect(video.hasAttribute("controls")).toBe(true);
  const metadata = JSON.parse(
    page.querySelector("#video-object-jsonld")!.textContent!
  );
  expect(metadata.contentUrl).toBe(
    "https://media.trackdraw.app/landing/friday-practice.webm"
  );
  expect(
    video.querySelector('source[type="video/webm"]')?.getAttribute("src")
  ).toBe(metadata.contentUrl);
  expect(
    video.querySelector('source[type="video/mp4"]')?.getAttribute("src")
  ).toBe("https://media.trackdraw.app/landing/friday-practice.mp4");
  expect(video.getAttribute("poster")).toBe(
    "/assets/landing/friday-practice.webp"
  );
  expect(new URL(metadata.thumbnailUrl[0]).pathname).toBe(
    video.getAttribute("poster")
  );
  expect(page.querySelector("#studio-demo-description")?.textContent).toContain(
    metadata.description
  );
  const faq = JSON.parse(page.querySelector("#faq-page-jsonld")!.textContent!);
  expect(faq.mainEntity.map((item: { name: string }) => item.name)).toEqual(
    Array.from(
      page.querySelectorAll("#faq button"),
      (button) => button.textContent
    )
  );
});

it("shows one answer at a time, each with its own guide", () => {
  const { container, unmount } = render(
    <IntlProvider locale="en" timeZone="UTC" messages={{ landing }}>
      <Home />
    </IntlProvider>
  );
  const answers = container.querySelectorAll<HTMLElement>(
    '#faq [id^="faq-answer-"]'
  );
  expect(
    Array.from(answers, (answer) => answer.querySelector("a")?.textContent)
  ).toEqual(landing.faq.guides);
  const visible = () => Array.from(answers).filter(({ hidden }) => !hidden);
  expect(visible()).toEqual([answers[0]]);
  fireEvent.click(
    screen.getByRole("button", { name: landing.faq.items[3].question })
  );
  expect(visible()).toEqual([answers[3]]);
  unmount();
});

it.each([true, false])(
  "starts the visible demo only when motion is allowed (reduce=%s)",
  (reduce) => {
    let notify!: (entry: Partial<IntersectionObserverEntry>[]) => void;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private callback: typeof notify) {}
        observe(element: Element) {
          if (element instanceof HTMLVideoElement) notify = this.callback;
        }
        unobserve = vi.fn();
        disconnect = disconnect;
      }
    );
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: reduce && query === "(prefers-reduced-motion: reduce)",
    }));
    try {
      const { container, unmount } = render(
        <IntlProvider locale="en" timeZone="UTC" messages={{ landing }}>
          <Home />
        </IntlProvider>
      );
      const video = container.querySelector("video")!;
      const play = vi
        .spyOn(video, "play")
        .mockRejectedValue(new Error("Blocked"));
      notify([{ isIntersecting: false }]);
      expect(play).not.toHaveBeenCalled();
      notify([{ isIntersecting: true }]);
      expect(disconnect).toHaveBeenCalled();
      expect(play).toHaveBeenCalledTimes(reduce ? 0 : 1);
      expect(video.controls).toBe(true);
      unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  }
);
