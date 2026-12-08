import { useSyncExternalStore } from "react";
import { settingsJson } from "../settings/transport.mjs";

// Only the dedicated Settings entry sets a session. Studio retains its local repository contract.
let snapshot = { data: null, isPending: false, error: null };
const listeners = new Set();
export function setDesktopSettingsUser(user) {
  snapshot = { data: user ? { user } : null, isPending: false, error: null };
  for (const listener of listeners) listener();
}
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const post = (path, body) =>
  settingsJson(path, { method: "POST", body: JSON.stringify(body ?? {}) });
const unavailable = async () => {
  throw new Error(
    "Passkey registration is not available in this installed app."
  );
};
export function isDevAuthShimEnabled() {
  return false;
}
export const authClient = {
  useSession: () => useSyncExternalStore(subscribe, () => snapshot),
  signOut: () => window.trackdrawDesktop.signOut(),
  updateProfileName: async (name) => {
    await post("/api/auth/update-user", { name });
    if (snapshot.data) setDesktopSettingsUser({ ...snapshot.data.user, name });
  },
  deleteUser: async () => {
    const result = await post("/api/auth/delete-user");
    setDesktopSettingsUser(null);
    return result;
  },
  changeEmail: (body) => post("/api/auth/change-email", body),
  passkey: {
    list: () => settingsJson("/api/auth/passkey/list-user-passkeys"),
    add: unavailable,
    update: (body) => post("/api/auth/passkey/update-passkey", body),
    remove: (id) => post("/api/auth/passkey/delete-passkey", { id }),
  },
};
