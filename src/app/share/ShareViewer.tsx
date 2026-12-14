import { createClientOnlyFn } from "@tanstack/react-start";
import type { RegisteredRouter } from "@tanstack/react-router";

import { browserLazy } from "@/lib/browser-lazy";
import { Link } from "@tanstack/react-router";
import { useCurrentPath, useUrlSearchParams } from "@/hooks/use-url-location";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "use-intl";
import { useEditor } from "@/store/editor";
import { ContextOverlayCard } from "@/components/editor/ContextOverlayCard";
import { getShareTitle } from "@/lib/share";
import { parseEditorView, type EditorView } from "@/lib/editor/view";
import { ArrowRight, Eye } from "lucide-react";
import type { TrackDesign } from "@/lib/types";
import { trackProductEvent } from "@/lib/product-events";
import ShareViewerLoading from "./ShareViewerLoading";

const EditorShell = browserLazy(
  createClientOnlyFn(() => import("@/components/editor/viewer/EditorShell")),
  {
    fallback: () => <ShareViewerLoading />,
  }
);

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
    // Storage blocked; dismissal still applies for this visit.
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
  const t = useTranslations("share.viewer");
  const tFallback = useTranslations("share.fallback");
  const tViewMode = useTranslations("editor.viewModeSwitch");
  const replaceDesign = useEditor((s) => s.replaceDesign);
  const searchParams = useUrlSearchParams();
  const pathname = useCurrentPath();
  const [dismissedThisVisit, setDismissedThisVisit] = useState(false);
  // Server snapshot hides the intro so returning visitors never see it flash.
  const storedIntroDismissed = useSyncExternalStore(
    subscribeToStorage,
    () => readIntroDismissed(shareToken),
    () => true
  );
  const introDismissed = dismissedThisVisit || storedIntroDismissed;
  const currentView = parseEditorView(searchParams.get("view")) ?? initialTab;
  const alternateView = currentView === "3d" ? "2d" : "3d";
  const alternateViewLabel =
    alternateView === "3d"
      ? tViewMode("preview3dShort")
      : tViewMode("canvas2dShort");
  const studioHref = `/studio?token=${encodeURIComponent(studioSeedToken)}&view=${currentView}`;
  const shareTitle = getShareTitle(design, {
    untitledTitle: tFallback("untitled"),
    formatDescription: (title) => tFallback("readOnlyDescription", { title }),
  });
  const authorName = design.authorName?.trim();
  const introDescription = authorName
    ? t("sharedByReadOnly", { author: authorName, view: alternateViewLabel })
    : t("readOnlyNoAuthor", { view: alternateViewLabel });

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
      />
      {!introDismissed && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(3.75rem+env(safe-area-inset-top))] z-30 flex justify-center px-3 sm:top-14">
          <ContextOverlayCard
            icon={<Eye className="size-3.5" />}
            title={shareTitle}
            description={introDescription}
            dismissLabel={t("dismissIntro")}
            onDismiss={() => {
              persistIntroDismissed(shareToken);
              setDismissedThisVisit(true);
            }}
            variant="subtle"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Link<RegisteredRouter, string, string>
                  href={`${pathname}?view=${alternateView}`}
                  preload={false}
                  className="border-border bg-background hover:bg-muted text-foreground inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors"
                >
                  {t("openView", { view: alternateViewLabel })}
                </Link>
                <Link<RegisteredRouter, string, string>
                  href={studioHref}
                  preload={false}
                  className="border-border bg-background hover:bg-muted text-foreground inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors"
                >
                  {t("makeEditableCopy")}
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
