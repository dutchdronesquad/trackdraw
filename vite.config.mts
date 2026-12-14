import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig(({ command }) => ({
  define: Object.fromEntries(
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
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@lang": fileURLToPath(new URL("./lang", import.meta.url)),
    },
  },
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      remoteBindings: false,
      config: (config) => ({
        ...(command === "serve"
          ? { assets: { ...config.assets, run_worker_first: false } }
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
    tanstackStart({ serverFns: { base: "/api/_server" } }),
    react(),
    tailwindcss(),
  ],
}));
