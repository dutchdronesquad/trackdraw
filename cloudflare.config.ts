import { bindings, defineConfig, triggers } from "cf/config";
import { d1Databases } from "./scripts/d1_databases.mjs";

// `--mode dev` selects the preview Worker. Every other mode is production.
export default defineConfig(({ mode }) => {
  const dev = mode === "dev";

  return {
    worker: {
      name: dev ? "trackdraw-preview" : "trackdraw",
      entrypoint: "./src/server.ts",
      compatibilityDate: "2026-03-27",
      compatibilityFlags: [
        "nodejs_compat",
        "nodejs_compat_populate_process_env",
      ],
      workersDev: false,
      previewUrls: false,
      observability: {
        enabled: true,
        logs: { invocationLogs: true },
      },
      triggers: [
        triggers.scheduled({ schedule: "0 0 * * *" }),
        triggers.scheduled({ schedule: "15,30,45 * * * *" }),
      ],
      assets: {
        runWorkerFirst: ["/*", "!/assets/*", "!/locales/*", "!/favicon.ico"],
      },
      env: {
        ASSETS: bindings.assets(),
        DB: bindings.d1(dev ? d1Databases.dev : d1Databases.production),
        MEDIA_BUCKET: bindings.r2({
          name: dev ? "trackdraw-preview-media" : "trackdraw-media",
        }),
        ...(dev
          ? {
              PREVIEW_LOGIN_LIMIT: bindings.rateLimit({
                namespace: "1345",
                simple: { limit: 5, period: 60 },
              }),
            }
          : {}),
        NEXT_PUBLIC_SITE_URL: bindings.text(
          dev ? "https://preview.trackdraw.app" : "https://trackdraw.app"
        ),
        NEXT_PUBLIC_APP_ENV: bindings.text(dev ? "development" : "production"),
        PLUNK_FROM_EMAIL: bindings.text("noreply@emails.trackdraw.app"),
        PLUNK_REPLY_TO_EMAIL: bindings.text("info@trackdraw.app"),
      },
    },
  };
});
