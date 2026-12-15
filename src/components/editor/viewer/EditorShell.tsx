import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useCurrentPath, useUrlSearchParams } from "@/hooks/use-url-location";
import { useNavigate } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { useTranslations } from "use-intl";
import type {
  TrackCanvasHandle,
  TrackCanvasProps,
} from "@/components/canvas/editor/TrackCanvas";
import type {
  TrackPreview3DHandle,
  TrackPreview3DProps,
} from "@/components/canvas/editor/TrackPreview3D";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import { useSyncedEditorView } from "@/hooks/editor/useSyncedEditorView";
import type { EditorView } from "@/lib/editor/view";
import { useEditor } from "@/store/editor";
import { selectHasPath } from "@/store/selectors";

function loadTrackPreview3D() {
  return import("@/components/canvas/viewer/TrackPreview3D");
}

function Loading3DPlaceholder() {
  const t = useTranslations("editor.shell");
  return (
    <div className="text-muted-foreground/40 flex h-full items-center justify-center text-xs">
      {t("loading3d")}
    </div>
  );
}

const TrackPreview3D = browserLazy<TrackPreview3DProps>(
  createClientOnlyFn(() => loadTrackPreview3D()),
  {
    fallback: Loading3DPlaceholder,
  }
) as ForwardRefExoticComponent<
  TrackPreview3DProps & RefAttributes<TrackPreview3DHandle>
>;

const TrackCanvas = browserLazy<TrackCanvasProps>(
  createClientOnlyFn(() => import("@/components/canvas/viewer/TrackCanvas")),
  {}
) as ForwardRefExoticComponent<
  TrackCanvasProps & RefAttributes<TrackCanvasHandle>
>;

const ShareDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/ShareDialog")),
  {}
);

const FeedbackDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/FeedbackDialog")),
  {}
);

const Header = browserLazy(
  createClientOnlyFn(() => import("./Header")),
  {}
);

const MobilePanels = browserLazy(
  createClientOnlyFn(() => import("./MobilePanels")),
  {}
);

export default function EditorShell({
  initialTab = "2d",
  embedMode = false,
  privateProject = false,
  title,
  studioHref,
  existingShareMode = false,
}: {
  initialTab?: EditorView;
  embedMode?: boolean;
  privateProject?: boolean;
  title?: string;
  studioHref?: string;
  existingShareMode?: boolean;
}) {
  usePerfMetric("render:viewer/EditorShell");

  const t = useTranslations("editor.shell");
  const hasPath = useEditor(selectHasPath);
  const designLoadVersion = useEditor((state) => state.ui.designLoadVersion);
  const designTitle = useEditor((state) => state.track.design.title);
  const effectiveTitle = title ?? (designTitle || t("untitledTrack"));
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const pathname = useCurrentPath();
  const searchParams = useUrlSearchParams();
  const canvasRef = useRef<TrackCanvasHandle>(null);
  const preview3DRef = useRef<TrackPreview3DHandle>(null);
  const [tab, setTab] = useSyncedEditorView(initialTab);
  const [hasVisited3D, setHasVisited3D] = useState(initialTab === "3d");
  const [readOnlyMenuOpen, setReadOnlyMenuOpen] = useState(false);
  const [mobileRulersEnabled, setMobileRulersEnabled] = useState(false);
  const [mobileGizmoEnabled, setMobileGizmoEnabled] = useState(false);
  const [showObstacleNumbers, setShowObstacleNumbers] = useState(true);
  const [pendingFlyThroughStart, setPendingFlyThroughStart] = useState(false);
  const [mobileFlyModeActive, setMobileFlyModeActive] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    if (hasVisited3D) return;

    const timeoutId = window.setTimeout(() => {
      void loadTrackPreview3D();
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [hasVisited3D]);

  useEffect(() => {
    if (!pendingFlyThroughStart || tab !== "3d") return;

    let frameId = 0;

    const tryStart = () => {
      if (preview3DRef.current) {
        preview3DRef.current.startFlyThrough();
        setPendingFlyThroughStart(false);
        return;
      }
      frameId = window.requestAnimationFrame(tryStart);
    };

    frameId = window.requestAnimationFrame(tryStart);
    return () => window.cancelAnimationFrame(frameId);
  }, [pendingFlyThroughStart, tab]);

  const handleTabChange = useCallback(
    (nextTab: EditorView) => {
      if (tab === "3d" || nextTab === "3d") {
        setHasVisited3D(true);
      }
      setTab(nextTab);
      const params = new URLSearchParams(searchParams.toString());
      params.set("view", nextTab);
      const nextQuery = params.toString();
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      navigate({ href: nextUrl, replace: true, resetScroll: false });
    },
    [pathname, navigate, searchParams, setTab, tab]
  );

  return (
    <>
      <div className="bg-background text-foreground relative flex h-full min-h-0 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Header
            tab={tab}
            onTabChange={handleTabChange}
            embedMode={embedMode || privateProject}
            contextLabel={privateProject ? t("privateTeamPreview") : undefined}
            title={effectiveTitle}
            studioHref={studioHref}
            showObstacleNumbers={showObstacleNumbers}
            onToggleObstacleNumbers={() =>
              setShowObstacleNumbers((current) => !current)
            }
            onShare={privateProject ? undefined : () => setShareOpen(true)}
            onFeedback={() => setFeedbackOpen(true)}
          />

          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="bg-canvas relative min-h-0 flex-1 overflow-hidden">
                <div
                  className="absolute inset-0"
                  style={{
                    visibility: tab === "2d" ? "visible" : "hidden",
                    pointerEvents: tab === "2d" ? "auto" : "none",
                  }}
                >
                  <TrackCanvas
                    ref={canvasRef}
                    mobileRulersEnabled={mobileRulersEnabled}
                    showObstacleNumbers={showObstacleNumbers}
                  />
                </div>
                {hasVisited3D || tab === "3d" ? (
                  <div
                    className="absolute inset-0"
                    style={{ display: tab === "3d" ? "block" : "none" }}
                  >
                    <TrackPreview3D
                      key={designLoadVersion}
                      ref={preview3DRef}
                      active={tab === "3d"}
                      showGizmo={mobileGizmoEnabled}
                      onFlyModeChange={setMobileFlyModeActive}
                      readOnly
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {isMobile ? (
          <MobilePanels
            hasPath={hasPath}
            mobileFlyModeActive={mobileFlyModeActive}
            mobileGizmoEnabled={mobileGizmoEnabled}
            mobileObstacleNumbersEnabled={showObstacleNumbers}
            mobileRulersEnabled={mobileRulersEnabled}
            embedMode={embedMode || privateProject}
            onFitView={() => {
              if (tab === "3d") preview3DRef.current?.fitCourse();
              else canvasRef.current?.fitToWindow();
            }}
            onSetMobileGizmoEnabled={setMobileGizmoEnabled}
            onSetMobileObstacleNumbersEnabled={setShowObstacleNumbers}
            onSetMobileRulersEnabled={setMobileRulersEnabled}
            onShare={() => {
              setShareOpen(true);
              setReadOnlyMenuOpen(false);
            }}
            onFeedback={() => setFeedbackOpen(true)}
            onStartFlyThrough={() => {
              handleTabChange("3d");
              setPendingFlyThroughStart(true);
            }}
            onTabChange={handleTabChange}
            onSetReadOnlyMenuOpen={setReadOnlyMenuOpen}
            readOnlyMenuOpen={readOnlyMenuOpen}
            saveStatusLabel={
              privateProject
                ? t("privateTeamPreview")
                : embedMode
                  ? t("embeddedTrack")
                  : t("sharedPreview")
            }
            studioHref={studioHref}
            tab={tab}
          />
        ) : null}
      </div>

      {shareOpen && !embedMode && !privateProject ? (
        <ShareDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          hasPath={hasPath}
          existingShareMode={existingShareMode}
        />
      ) : null}
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </>
  );
}
