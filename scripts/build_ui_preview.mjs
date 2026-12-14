import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
const origin = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:8792";
execFileSync("npm", ["run", "i18n:sync-assets"], { stdio: "inherit" });
execFileSync("vite", ["build"], {
  stdio: "inherit",
  env: {
    ...process.env,
    CLOUDFLARE_ENV: "",
    TRACKDRAW_BUILD_TARGET: "ui-preview",
    NEXT_PUBLIC_SITE_URL: origin,
    NEXT_PUBLIC_APP_ENV: "development",
    NEXT_PUBLIC_APP_VERSION: `preview-${process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ?? "local"}`,
  },
});
// Never publish a server bundle or connect this preview to Cloudflare bindings.
rmSync("dist/server", { recursive: true, force: true });
const messages = JSON.parse(readFileSync("lang/en-US/common.json", "utf8"));
mkdirSync("dist/client/ui-preview", { recursive: true });
writeFileSync("dist/client/ui-preview/session.json", "null");
writeFileSync(
  "dist/client/ui-preview/unavailable.json",
  JSON.stringify({
    ok: false,
    error: { message: messages.uiPreview.backendUnavailable },
  })
);

execFileSync(process.execPath, ["scripts/check_ui_preview.mjs"], {
  stdio: "inherit",
});
