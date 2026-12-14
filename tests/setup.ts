import { createElement, type ReactElement, type ReactNode } from "react";
import { vi } from "vitest";
import { IntlProvider } from "use-intl";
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
            IntlProvider as never,
            { locale: "en", messages } as never,
            children
          )) as never,
        ...options,
      }),
  };
});

vi.mock("@/i18n/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/i18n/server")>();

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

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-router")>();
  const { createRouterDouble } = await import("./helpers/router");
  return { ...actual, ...createRouterDouble() };
});
vi.mock("@tanstack/react-start/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start/server")>()),
  getRequestHeaders: () => new Headers(),
  getRequestHeader: () => undefined,
  getCookie: () => undefined,
}));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  createServerFn: () => {
    let validate: unknown;
    const builder = {
      validator: (value: unknown) => {
        validate = value;
        return builder;
      },
      handler:
        (handler: (context: { data: unknown }) => unknown) =>
        async (options?: { data?: unknown }) => {
          const data =
            typeof validate === "function"
              ? validate(options?.data)
              : validate && typeof validate === "object" && "parse" in validate
                ? (validate as { parse: (value: unknown) => unknown }).parse(
                    options?.data
                  )
                : options?.data;
          return handler({ data });
        },
    };
    return builder;
  },
}));
