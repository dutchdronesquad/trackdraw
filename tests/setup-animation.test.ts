// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";

describe("animation test environment", () => {
  it("calls finish handlers with their animation as this", () => {
    const animation = new Animation();
    const onFinish = vi.fn(function (this: Animation) {
      expect(this).toBe(animation);
    });

    animation.onfinish = onFinish;
    expect(animation.onfinish).toBe(onFinish);
    animation.finish();
    expect(onFinish).toHaveBeenCalledOnce();

    animation.onfinish = null;
    expect(animation.onfinish).toBeNull();
    animation.finish();
    expect(onFinish).toHaveBeenCalledOnce();
  });
});
