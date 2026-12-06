import { createElement, type ReactElement, type ReactNode } from "react";
import { vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import { createTranslator } from "use-intl/core";
import * as en from "@lang/en-US";

const messages = { ...en };

const animationCancelPatch = Symbol.for(
  "trackdraw.tests.animation-cancel-patch"
);

if (
  typeof Animation !== "undefined" &&
  !(Animation.prototype as Animation & Record<symbol, boolean>)[
    animationCancelPatch
  ]
) {
  const originalCancel = Animation.prototype.cancel;

  Object.defineProperty(Animation.prototype, animationCancelPatch, {
    configurable: true,
    value: true,
  });
  Animation.prototype.cancel = function cancelWithoutUnhandledRejection() {
    void this.finished.catch(() => undefined);
    originalCancel.call(this);
  };

  // Happy DOM invokes onfinish without its Animation receiver. Motion's
  // native completion handler relies on the browser's this binding.
  let finishPrototype: object | null = Animation.prototype;
  while (finishPrototype && !Object.hasOwn(finishPrototype, "onfinish")) {
    finishPrototype = Object.getPrototypeOf(finishPrototype);
  }
  const finishDescriptor = finishPrototype
    ? Object.getOwnPropertyDescriptor(finishPrototype, "onfinish")
    : undefined;
  if (finishDescriptor?.set) {
    const setOnFinish = finishDescriptor.set;
    const handlers = new WeakMap<Animation, Animation["onfinish"]>();

    Object.defineProperty(Animation.prototype, "onfinish", {
      configurable: true,
      get(this: Animation) {
        return handlers.get(this) ?? null;
      },
      set(this: Animation, handler: Animation["onfinish"]) {
        handlers.set(this, handler);
        setOnFinish.call(this, handler?.bind(this) ?? null);
      },
    });
  }
}

vi.mock("@testing-library/react", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@testing-library/react")>();

  return {
    ...actual,
    render: (ui: ReactElement, options?: Parameters<typeof actual.render>[1]) =>
      actual.render(ui, {
        wrapper: (({ children }: { children: ReactNode }) =>
          createElement(
            NextIntlClientProvider as never,
            { locale: "en", messages } as never,
            children
          )) as never,
        ...options,
      }),
  };
});

vi.mock("next-intl/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl/server")>();

  return {
    ...actual,
    getTranslations: async (
      namespaceOrOpts?: string | { namespace?: string }
    ) => {
      const namespace =
        typeof namespaceOrOpts === "string"
          ? namespaceOrOpts
          : namespaceOrOpts?.namespace;
      return createTranslator({
        locale: "en",
        messages,
        namespace: namespace as never,
      });
    },
    getLocale: async () => "en",
    getMessages: async () => messages,
  };
});
