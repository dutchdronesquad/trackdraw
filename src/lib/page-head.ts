import {
  DEFAULT_SOCIAL_IMAGE,
  DEFAULT_SOCIAL_IMAGE_HEIGHT,
  DEFAULT_SOCIAL_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_ALT,
  getSiteUrl,
  isDevelopmentBuild,
} from "./seo";
export function pageHead(
  title: string,
  description: string,
  path: string,
  options: {
    index?: boolean;
    follow?: boolean;
    absoluteTitle?: boolean;
    referrer?: string;
    socialTitle?: string;
    socialDescription?: string;
  } = {}
) {
  const canonical = new URL(path, getSiteUrl()).href;
  const image = new URL(DEFAULT_SOCIAL_IMAGE, getSiteUrl()).href;
  return {
    meta: [
      { title: options.absoluteTitle ? title : `${title} · TrackDraw` },
      { name: "description", content: description },
      {
        name: "robots",
        content: isDevelopmentBuild()
          ? "noindex, nofollow"
          : `${options.index === false ? "noindex" : "index"}, ${options.follow === false ? "nofollow" : "follow"}`,
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "TrackDraw" },
      { property: "og:title", content: options.socialTitle ?? title },
      {
        property: "og:description",
        content: options.socialDescription ?? description,
      },
      { property: "og:url", content: canonical },
      { property: "og:image", content: image },
      {
        property: "og:image:width",
        content: String(DEFAULT_SOCIAL_IMAGE_WIDTH),
      },
      {
        property: "og:image:height",
        content: String(DEFAULT_SOCIAL_IMAGE_HEIGHT),
      },
      { property: "og:image:alt", content: DEFAULT_OG_IMAGE_ALT },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: options.socialTitle ?? title },
      {
        name: "twitter:description",
        content: options.socialDescription ?? description,
      },
      { name: "twitter:image", content: image },
      ...(options.referrer
        ? [{ name: "referrer", content: options.referrer }]
        : []),
    ],
    links: [{ rel: "canonical", href: canonical }],
  };
}
