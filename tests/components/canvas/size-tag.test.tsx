// @vitest-environment happy-dom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SizeTag } from "@/components/canvas/renderers/shape2d/size-tag";
vi.mock("react-konva", () => ({
  Group: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Rect: () => null,
  Text: ({ fontSize, text }: { fontSize: number; text: string }) => (
    <span data-font-size={fontSize}>{text}</span>
  ),
}));
afterEach(cleanup);
it.each([0.5, 1, 5, 6])(
  "keeps compact measurements readable at %sx zoom",
  (viewportScale) => {
    const { getByText } = render(
      <SizeTag
        glyph={() => null}
        viewportScale={viewportScale}
        halfDepth={3}
        halfWidth={6}
        isDark={false}
        ppm={20}
        rotation={90}
        text="0.6 m across flats"
      />
    );
    expect(
      Number(getByText("0.6 m across flats").dataset.fontSize) * viewportScale
    ).toBe(10);
  }
);
