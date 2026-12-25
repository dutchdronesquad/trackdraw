import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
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
              ...(command === "serve"
                ? { assets: { ...config.assets, run_worker_first: false } }
                : {}),
              ...(privatePreview
                ? { assets: { ...config.assets, run_worker_first: true } }
                : {}),
              vars: {
                ...config.vars,
                ...(process.env.TRACKDRAW_BUILD_TARGET === "local" ||
                !process.env.TRACKDRAW_BUILD_TARGET
                  ? {
                      NEXT_PUBLIC_SITE_URL: "http://localhost:8787",
                      NEXT_PUBLIC_APP_ENV: "development",
                    }
                  : {}),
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
