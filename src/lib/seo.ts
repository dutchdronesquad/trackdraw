export const SITE_NAME = "TrackDraw";
export const SITE_TITLE = "TrackDraw";
export const SITE_DESCRIPTION =
  "TrackDraw is a browser-based drone race track builder for planning FPV race tracks to scale, reviewing flow in 3D, and sharing race-day layouts.";
export const SITE_TAGLINE = "Drone Race Track Builder";
export const SITE_KEYWORDS = [
  "FPV",
  "drone racing",
  "drone race track builder",
  "track design",
  "race track planner",
  "FPV track builder",
  "Dutch Drone Squad",
];
export const SITE_AUTHOR = {
  name: "Dutch Drone Squad",
  url: "https://dutchdronesquad.nl",
};
export const DEFAULT_SOCIAL_IMAGE_PATH = "/assets/landing/friday-field.jpg";
export const DEFAULT_SOCIAL_IMAGE_WIDTH = 1200;
export const DEFAULT_SOCIAL_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE_ALT =
  "Friday practice in TrackDraw with three gates and a Race Line on a Daylight field";
export const DEFAULT_LANDING_DEMO_POSTER =
  "/assets/landing/friday-practice.webp";
const landingDemoBaseUrl =
  "https://media.trackdraw.app/landing/friday-practice";
export const LANDING_DEMO_VIDEO_URL = `${landingDemoBaseUrl}.webm`;
export const LANDING_DEMO_MOBILE_URL = `${landingDemoBaseUrl}.mp4`;

const JSON_LD_ESCAPE_LOOKUP: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

export function getSiteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://trackdraw.app";
}

export function isDevelopmentBuild() {
  return process.env.NEXT_PUBLIC_APP_ENV === "development";
}

export function serializeJsonLd(value: unknown) {
  const json = JSON.stringify(value);
  if (typeof json !== "string") {
    throw new Error("JSON-LD value must be serializable");
  }

  return json.replace(
    /[<>&\u2028\u2029]/g,
    (character) => JSON_LD_ESCAPE_LOOKUP[character]
  );
}

export const DEFAULT_SOCIAL_IMAGE = new URL(
  DEFAULT_SOCIAL_IMAGE_PATH,
  getSiteUrl()
).toString();
