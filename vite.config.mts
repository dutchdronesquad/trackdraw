import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { bindings } from "cf/config";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const privatePreview = process.env.TRACKDRAW_BUILD_TARGET === "dev";
const uiPreview = process.env.TRACKDRAW_BUILD_TARGET === "ui-preview";

export default defineConfig(({ command }) => ({
  define: {
    "import.meta.env.VITE_PRIVATE_PREVIEW": JSON.stringify(
      String(privatePreview)
    ),
    "import.meta.env.VITE_UI_PREVIEW": JSON.stringify(String(uiPreview)),
    ...Object.fromEntries(
      [
        "NEXT_PUBLIC_SITE_URL",
        "NEXT_PUBLIC_APP_ENV",
        "NEXT_PUBLIC_APP_VERSION",
        "NEXT_PUBLIC_COMMIT_SHA",
      ].map((key) => [
        `process.env.${key}`,
        JSON.stringify(
          process.env[key] ??
            (key === "NEXT_PUBLIC_SITE_URL"
              ? "http://localhost:8787"
              : key === "NEXT_PUBLIC_APP_ENV"
                ? "development"
                : "dev")
        ),
      ])
    ),
  },
  ...(uiPreview
    ? { build: { rolldownOptions: { external: ["cloudflare:workers"] } } }
    : {}),
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@lang": fileURLToPath(new URL("./lang", import.meta.url)),
    },
  },
  plugins: [
    ...(!uiPreview
      ? [
          cloudflare({
            viteEnvironment: { name: "ssr" },
            remoteBindings: false,
            config: (config) => ({
              ...config,
              worker: config.worker && {
                ...config.worker,
                assets: {
                  ...config.worker.assets,
                  ...(command === "serve" ? { runWorkerFirst: false } : {}),
                  ...(privatePreview ? { runWorkerFirst: true } : {}),
                },
                env: {
                  ...config.worker.env,
                  ...(process.env.TRACKDRAW_BUILD_TARGET === "local" ||
                  !process.env.TRACKDRAW_BUILD_TARGET
                    ? {
                        NEXT_PUBLIC_SITE_URL: bindings.text(
                          "http://localhost:8787"
                        ),
                        NEXT_PUBLIC_APP_ENV: bindings.text("development"),
                      }
                    : {}),
                },
              },
            }),
          }),
        ]
      : []),
    tanstackStart({
      serverFns: { base: "/api/_server" },
      ...(uiPreview
        ? { server: { entry: "ui-preview/server.ts" }, spa: { enabled: true } }
        : {}),
    }),
    react(),
    tailwindcss(),
  ],
}));
