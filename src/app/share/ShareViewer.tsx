import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useUrlSearchParams } from "@/hooks/use-url-location";

import { useEffect, useSyncExternalStore } from "react";
import { useTranslations } from "use-intl";
import { useEditor } from "@/store/editor";
import { getShareTitle } from "@/lib/share";
import { parseEditorView, type EditorView } from "@/lib/editor/view";
import type { TrackDesign } from "@/lib/types";
import { trackProductEvent } from "@/lib/product-events";
import ShareViewerLoading from "./ShareViewerLoading";

const EditorShell = browserLazy(
  createClientOnlyFn(() => import("@/components/editor/viewer/EditorShell")),
  {
    fallback: () => <ShareViewerLoading />,
  }
);

// Kept from the earlier intro card so returning visitors stay dismissed.
const INTRO_DISMISSED_STORAGE_PREFIX = "trackdraw.shareIntroDismissed:";

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readIntroDismissed(shareToken: string) {
  try {
    return (
      window.localStorage.getItem(
        `${INTRO_DISMISSED_STORAGE_PREFIX}${shareToken}`
      ) === "1"
    );
  } catch {
    return false;
  }
}

function persistIntroDismissed(shareToken: string) {
  try {
    window.localStorage.setItem(
      `${INTRO_DISMISSED_STORAGE_PREFIX}${shareToken}`,
      "1"
    );
  } catch {
    // Storage blocked; the sheet simply opens again on the next visit.
  }
}

export default function ShareViewer({
  design,
  shareToken,
  studioSeedToken,
  initialTab = "2d",
}: {
  design: TrackDesign;
  shareToken: string;
  studioSeedToken: string;
  initialTab?: EditorView;
}) {
  const tFallback = useTranslations("share.fallback");
  const replaceDesign = useEditor((s) => s.replaceDesign);
  const searchParams = useUrlSearchParams();
  // Server snapshot keeps the mobile sheet closed until storage is readable.
  const introDismissed = useSyncExternalStore(
    subscribeToStorage,
    () => readIntroDismissed(shareToken),
    () => true
  );
  const currentView = parseEditorView(searchParams.get("view")) ?? initialTab;
  const studioHref = `/studio?token=${encodeURIComponent(studioSeedToken)}&view=${currentView}`;
  const shareTitle = getShareTitle(design, {
    untitledTitle: tFallback("untitled"),
    formatDescription: (title) => tFallback("readOnlyDescription", { title }),
  });

  useEffect(() => {
    replaceDesign(design);
  }, [design, replaceDesign]);

  useEffect(() => {
    trackProductEvent(
      "share.viewed",
      { shareToken, properties: { surface: "share" } },
      { oncePerSession: `share-view:${shareToken}` }
    );
  }, [shareToken]);

  return (
    <div className="relative h-dvh">
      <EditorShell
        initialTab={initialTab}
        title={shareTitle}
        studioHref={studioHref}
        existingShareMode
        trackInfo={{
          mobileInitiallyOpen: !introDismissed,
          onMobileClose: () => persistIntroDismissed(shareToken),
        }}
      />
    </div>
  );
}
