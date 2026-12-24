// @vitest-environment happy-dom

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
    page.querySelector('footer a[href="https://viewer.trackdraw.app/develop"]')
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
