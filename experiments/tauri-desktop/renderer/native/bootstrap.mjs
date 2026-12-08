import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { installNativeDownloads } from "./downloads.mjs";

const menuListeners = new Set();
const closeListeners = new Set();
// WKWebView gives web key handlers the first chance at menu shortcuts. Reserve
// Save Copy before the shared editor's Cmd/Ctrl+S snapshot handler consumes it.
window.addEventListener(
  "keydown",
  (event) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.shiftKey &&
      !event.altKey &&
      event.key.toLowerCase() === "s"
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) for (const callback of menuListeners) callback("save");
    }
  },
  true
);
await listen("desktop:menu", ({ payload }) => {
  for (const callback of menuListeners) callback(payload);
});
await listen("desktop:flush-before-close", () => {
  for (const callback of closeListeners) callback();
});
window.trackdrawDesktop = Object.freeze({
  platform: await invoke("desktop_platform"),
  projects: (name, payload = null) =>
    invoke("desktop_projects", { name, payload }),
  account: () => invoke("desktop_account"),
  signInSettings: () => invoke("desktop_sign_in_settings"),
  settingsRequest: (payload) => invoke("desktop_settings_request", { payload }),
  openSettings: (view = "profile") => invoke("desktop_open_settings", { view }),
  resizeSettings: (height) => invoke("desktop_resize_settings", { height }),
  closeSettings: () => invoke("desktop_close_settings"),
  onSettingsTab: (callback) =>
    listen("desktop:settings-tab", ({ payload }) => callback(payload)),
  onSettingsUpdated: (callback) => listen("desktop:settings-updated", callback),
  signIn: () => invoke("desktop_sign_in"),
  signOut: () => invoke("desktop_sign_out"),
  library: (scope, teamId = null, after = null) =>
    invoke("desktop_library", { scope, teamId, after }),
  project: (projectId, teamId = null) =>
    invoke("desktop_project", { projectId, teamId }),
  cloudCache: (accountId, projectId = null, teamId = null, record = null) =>
    invoke("desktop_cloud_cache", { accountId, projectId, teamId, record }),
  saveCloudProject: (accountId, body) =>
    invoke("desktop_save_cloud_project", { accountId, body }),
  openStudio: (target) => invoke("desktop_open_studio", { target }),
  cancelSignIn: () => invoke("desktop_cancel_sign_in"),
  finishClose: () => invoke("finish_close"),
  openProject: () => invoke("open_project"),
  saveProject: (payload) => invoke("save_project", { payload }),
  onMenuAction: (callback) => {
    menuListeners.add(callback);
    return () => menuListeners.delete(callback);
  },
  onCloseRequested: (callback) => {
    closeListeners.add(callback);
    return () => closeListeners.delete(callback);
  },
});
installNativeDownloads(
  (payload) => invoke("save_export", { payload }),
  async (error) => {
    const { toast } = await import("sonner");
    toast.error(String(error?.message || error));
  }
);
// Storage modules call the bridge on import, so renderer startup follows setup.
if (new URLSearchParams(location.search).has("settings"))
  await import("../settings/main.jsx");
else await import("../main.jsx");

// Activation runs after the bundled UI mounts. The host restores native chrome
// if the platform cannot supply custom controls; local editing remains usable.
if (window.trackdrawDesktop.platform !== "darwin") {
  await new Promise((resolve) => requestAnimationFrame(resolve));
  document.documentElement.dataset.desktopWindowFrame = await invoke(
    "desktop_activate_decoration"
  );
}
