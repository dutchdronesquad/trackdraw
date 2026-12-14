import "@tanstack/react-start/server-only";

import { getWorkerBindings } from "@/lib/server/cloudflare-bindings";
import { getDatabase } from "@/lib/server/db";
import { cleanupAccountDeletionMedia } from "@/lib/server/account-deletion";
import type { AccountDeletionMediaBucket } from "@/lib/server/account-deletion";

// Retired gallery previews can remain in the durable deletion queue until R2
// succeeds. Keep the existing binding and scheduled cleanup for that backlog.
export async function flushAccountDeletionMedia() {
  try {
    const env = (await getWorkerBindings()) as {
      MEDIA_BUCKET?: AccountDeletionMediaBucket;
    };
    await cleanupAccountDeletionMedia(
      await getDatabase(),
      env.MEDIA_BUCKET ?? null
    );
  } catch {
    console.error("[TrackDraw] Account media cleanup pending");
  }
}
