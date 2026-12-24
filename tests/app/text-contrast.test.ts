import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const light = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
const dark = css.slice(css.indexOf(".dark {"), css.indexOf("@theme inline"));

function token(theme: string, name: string) {
  const value = new RegExp(`--${name}: ([^;]+);`).exec(theme)?.[1];
  if (!value) throw new Error(`Missing --${name}`);
  return value;
}

function luminance(color: string) {
  if (color.startsWith("#")) {
    const [r, g, b] = [1, 3, 5].map((start) => {
      const channel = parseInt(color.slice(start, start + 2), 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const [lightness, chroma, hue] = (color.match(/[\d.]+/g) ?? []).map(Number);
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return (
    0.2126 * (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * (-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * (-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  );
}

function contrast(first: string, second: string) {
  const [high, low] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a
  );
  return (high + 0.05) / (low + 0.05);
}

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme text contrast", (_name, theme) => {
  it.each([
    "foreground",
    "muted-foreground",
    "brand-primary-text",
    "brand-secondary-text",
    "destructive",
  ])("keeps %s at 4.5:1 on every surface", (text) => {
    for (const surface of ["background", "card", "sidebar", "muted"]) {
      expect(
        contrast(token(theme, text), token(theme, surface)),
        surface
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(["primary", "destructive"])("keeps %s buttons at 4.5:1", (fill) => {
    expect(
      contrast(token(theme, fill), token(theme, `${fill}-foreground`))
    ).toBeGreaterThanOrEqual(4.5);
  });
});

it("keeps white text on the brand fill at 4.5:1", () => {
  expect(
    contrast(token(light, "brand-primary-solid"), "#ffffff")
  ).toBeGreaterThanOrEqual(4.5);
});
